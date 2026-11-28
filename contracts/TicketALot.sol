// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/// @title TicketALot — fair, verifiable allocation of scarce tickets/seats/drops on Avalanche
/// @notice Commit–reveal random draw, escrowed deposits, capped resale, single-use check-in.
contract TicketALot is ERC721, ReentrancyGuard {
    enum Phase { Registration, Drawn }

    struct Event {
        address organizer;
        string name;
        uint32 capacity;
        uint96 price;          // deposit / face value in wei
        uint16 maxResaleBps;   // 11000 = 110% of face value
        uint64 regDeadline;
        bytes32 seedCommit;    // keccak256(abi.encodePacked(seed))
        bytes32 seed;          // revealed at draw
        bytes32 randomness;    // keccak256(seed, prevrandao)
        Phase phase;
        uint32 issued;
        uint32 waitlistCursor; // next index in order[] to promote
        uint256 proceeds;      // withdrawable by organizer
    }

    struct Ticket { uint256 eventId; bool used; uint256 listPrice; } // listPrice 0 = not listed

    /// v2 settings per event (kept separate so the v1 `events()` getter is unchanged)
    struct Config {
        bool set;            // false = v1 event: fair draw, full refunds, no gifts
        uint8 mode;          // 0 = fair draw, 1 = entrance tickets (first come)
        uint16 refundBps;    // refund on return: 10000 = 100%, 9000 = 90%, 0 = no refunds
        bool giftsAllowed;   // holders may give their ticket away for free
        bool cancelled;
        uint256 withdrawn;   // organizer withdrawals, owed back if the event is cancelled
    }
    mapping(uint256 => Config) public config;
    /// Gate team on-chain: staff approved by the organizer can check tickets in.
    mapping(uint256 => mapping(address => bool)) public gateStaff;
    event GateStaffSet(uint256 indexed eventId, address indexed staff, bool allowed);

    /// v3 safety rules
    uint256 public constant DRAW_GRACE = 3 days;     // no draw this long after entries close -> everyone can take their deposit back
    uint256 public constant PAYOUT_DELAY = 7 days;   // events without a start time: sales unlock this long after entries close
    uint256 public constant MAX_CODE_TTL = 10 minutes; // a gate code (QR) lives at most this long
    mapping(uint256 => uint64) public startsAt;      // v3: when the event starts; sales stay locked until then
    event StartTimeSet(uint256 indexed eventId, uint64 startsAt);
    event Configured(uint256 indexed eventId, uint8 mode, uint16 refundBps, bool giftsAllowed);
    event Gifted(uint256 indexed tokenId, address from, address to);
    event Cancelled(uint256 indexed eventId);

    uint256 public eventCount;
    uint256 public nextTokenId = 1;
    mapping(uint256 => Event) public events;
    mapping(uint256 => address[]) private entrants;
    mapping(uint256 => address[]) private order;           // shuffled eligible list
    mapping(uint256 => mapping(address => bool)) public registered;
    mapping(uint256 => mapping(address => bool)) public flagged;
    mapping(uint256 => mapping(address => bool)) public won;
    mapping(uint256 => mapping(address => bool)) public refunded;
    mapping(uint256 => Ticket) public tickets;
    bool private marketTransfer;

    event EventCreated(uint256 indexed eventId, address indexed organizer, string name, uint32 capacity, uint96 price, bytes32 seedCommit);
    event Registered(uint256 indexed eventId, address indexed user);
    event Flagged(uint256 indexed eventId, address indexed user, string reason);
    event Drawn(uint256 indexed eventId, bytes32 seed, bytes32 randomness, uint256 eligible);
    event TicketIssued(uint256 indexed eventId, uint256 indexed tokenId, address indexed owner);
    event Refunded(uint256 indexed eventId, address indexed user, uint256 amount);
    event Listed(uint256 indexed tokenId, uint256 price);
    event Resold(uint256 indexed tokenId, address from, address to, uint256 price);
    event CheckedIn(uint256 indexed eventId, uint256 indexed tokenId);

    constructor() ERC721("Ticket-Lot Ticket", "TAL") {}

    modifier onlyOrganizer(uint256 id) { require(msg.sender == events[id].organizer, "not organizer"); _; }

    // ---------- Organizer ----------
    function createEvent(string calldata name, uint32 capacity, uint96 price, uint16 maxResaleBps,
                         uint64 regDeadline, bytes32 seedCommit) public returns (uint256 id) {
        require(capacity > 0 && maxResaleBps >= 10000 && regDeadline > block.timestamp, "bad params");
        id = ++eventCount;
        Event storage e = events[id];
        e.organizer = msg.sender; e.name = name; e.capacity = capacity; e.price = price;
        e.maxResaleBps = maxResaleBps; e.regDeadline = regDeadline; e.seedCommit = seedCommit;
        emit EventCreated(id, msg.sender, name, capacity, price, seedCommit);
    }

    /// @notice v2: create an event with a sale mode, refund policy and gift setting.
    function createEventV2(string calldata name, uint32 capacity, uint96 price, uint16 maxResaleBps, uint64 regDeadline,
                           bytes32 seedCommit, uint8 mode, uint16 refundBps, bool giftsAllowed) external returns (uint256 id) {
        id = _createConfigured(name, capacity, price, maxResaleBps, regDeadline, seedCommit, mode, refundBps, giftsAllowed);
    }

    /// @notice v3: as v2, plus the event's start time. Ticket sales can't be withdrawn before it.
    function createEventV3(string calldata name, uint32 capacity, uint96 price, uint16 maxResaleBps, uint64 regDeadline,
                           bytes32 seedCommit, uint8 mode, uint16 refundBps, bool giftsAllowed, uint64 startTime) external returns (uint256 id) {
        require(startTime >= regDeadline, "bad start");
        id = _createConfigured(name, capacity, price, maxResaleBps, regDeadline, seedCommit, mode, refundBps, giftsAllowed);
        startsAt[id] = startTime;
        emit StartTimeSet(id, startTime);
    }

    function _createConfigured(string calldata name, uint32 capacity, uint96 price, uint16 maxResaleBps, uint64 regDeadline,
                               bytes32 seedCommit, uint8 mode, uint16 refundBps, bool giftsAllowed) internal returns (uint256 id) {
        require(mode <= 1 && refundBps <= 10000, "bad settings");
        id = createEvent(name, capacity, price, maxResaleBps, regDeadline, seedCommit);
        config[id] = Config(true, mode, refundBps, giftsAllowed, false, 0);
        emit Configured(id, mode, refundBps, giftsAllowed);
    }

    /// @notice Cancel: every deposit becomes refundable. Anything already withdrawn must be paid back in.
    function cancelEvent(uint256 id) external payable onlyOrganizer(id) {
        Config storage c = config[id];
        require(!c.cancelled, "already cancelled");
        require(msg.value == c.withdrawn, "return withdrawn sales first");
        c.cancelled = true;
        events[id].proceeds += msg.value;
        emit Cancelled(id);
    }

    /// @notice AI agent recommends, organizer confirms. Every flag is public with a reason.
    function flag(uint256 id, address user, string calldata reason) external onlyOrganizer(id) {
        require(events[id].phase == Phase.Registration && registered[id][user], "cannot flag");
        flagged[id][user] = true;
        emit Flagged(id, user, reason);
    }

    /// @notice Reveal the committed seed and run the draw. Anyone can re-run the same shuffle.
    function draw(uint256 id, bytes32 seed) external onlyOrganizer(id) {
        Event storage e = events[id];
        require(e.phase == Phase.Registration, "already drawn");
        require(config[id].mode == 0 && !config[id].cancelled, "not a draw event");
        require(!drawExpired(id), "draw window passed: entrants can claim refunds");
        require(keccak256(abi.encodePacked(seed)) == e.seedCommit, "seed mismatch");
        e.seed = seed;
        e.randomness = keccak256(abi.encodePacked(seed, block.prevrandao));

        address[] storage o = order[id];
        address[] storage all = entrants[id];
        for (uint256 i; i < all.length; i++) if (!flagged[id][all[i]]) o.push(all[i]);
        for (uint256 i = o.length; i > 1; i--) {               // Fisher–Yates
            uint256 j = uint256(keccak256(abi.encodePacked(e.randomness, i - 1))) % i;
            (o[i - 1], o[j]) = (o[j], o[i - 1]);
        }
        uint256 n = o.length < e.capacity ? o.length : e.capacity;
        for (uint256 k; k < n; k++) _issue(id, o[k]);
        e.waitlistCursor = uint32(n);
        e.phase = Phase.Drawn;
        emit Drawn(id, seed, e.randomness, o.length);
    }

    /// @notice Organizer approves or removes a gate worker for one event.
    function setGateStaff(uint256 id, address staff, bool allowed) external onlyOrganizer(id) {
        gateStaff[id][staff] = allowed;
        emit GateStaffSet(id, staff, allowed);
    }

    /// @notice Gate check-in by the organizer or approved gate staff. The holder's wallet signs a short-lived
    ///         code (the QR), so a screenshot expires within minutes and works only once.
    function checkIn(uint256 tokenId, uint256 deadline, bytes calldata holderSig) external {
        uint256 eid = tickets[tokenId].eventId;
        require(msg.sender == events[eid].organizer || gateStaff[eid][msg.sender], "not gate staff");
        require(!tickets[tokenId].used, "already used");
        require(!config[tickets[tokenId].eventId].cancelled, "event cancelled");
        require(block.timestamp <= deadline, "gate code expired");
        require(deadline <= block.timestamp + MAX_CODE_TTL, "gate code lives too long");
        address holder = _requireOwned(tokenId);
        bytes32 digest = MessageHashUtils.toEthSignedMessageHash(checkInDigest(tokenId, deadline));
        require(ECDSA.recover(digest, holderSig) == holder, "not signed by the ticket holder");
        tickets[tokenId].used = true;
        tickets[tokenId].listPrice = 0;
        emit CheckedIn(tickets[tokenId].eventId, tokenId);
    }

    function withdrawProceeds(uint256 id) external onlyOrganizer(id) nonReentrant {
        require(!config[id].cancelled, "event cancelled");
        require(block.timestamp >= payoutTime(id), "sales locked until the event starts");
        uint256 amt = events[id].proceeds; events[id].proceeds = 0;
        config[id].withdrawn += amt;
        _pay(msg.sender, amt);
    }

    // ---------- Participants ----------
    /// @notice v2 entrance tickets: buy straight away until sold out (one per wallet).
    function buyTicket(uint256 id) external payable nonReentrant {
        Event storage e = events[id];
        Config storage c = config[id];
        require(c.mode == 1 && !c.cancelled && block.timestamp <= e.regDeadline, "not on sale");
        require(e.issued < e.capacity, "sold out");
        require(!registered[id][msg.sender], "one ticket per wallet");
        require(msg.value == e.price, "wrong price");
        registered[id][msg.sender] = true;
        entrants[id].push(msg.sender);
        emit Registered(id, msg.sender);
        _issue(id, msg.sender);
    }

    /// @notice v2: give your ticket to a friend for free (if the organizer allows gifts).
    function giftTicket(uint256 tokenId, address to) external {
        require(ownerOf(tokenId) == msg.sender && !tickets[tokenId].used, "cannot gift");
        require(config[tickets[tokenId].eventId].giftsAllowed, "gifts not allowed");
        require(to != address(0) && to != msg.sender, "bad recipient");
        tickets[tokenId].listPrice = 0;
        marketTransfer = true; _transfer(msg.sender, to, tokenId); marketTransfer = false;
        emit Gifted(tokenId, msg.sender, to);
    }

    function register(uint256 id) external payable {
        Event storage e = events[id];
        require(config[id].mode == 0 && !config[id].cancelled, "not a draw event");
        require(e.organizer != address(0) && e.phase == Phase.Registration && block.timestamp <= e.regDeadline, "closed");
        require(!registered[id][msg.sender], "one entry per wallet");
        require(msg.value == e.price, "wrong deposit");
        registered[id][msg.sender] = true;
        entrants[id].push(msg.sender);
        emit Registered(id, msg.sender);
    }

    /// @notice Non-winners (and flagged) pull their deposit back.
    function claimRefund(uint256 id) external nonReentrant {
        Event storage e = events[id];
        require(registered[id][msg.sender] && !refunded[id][msg.sender], "no refund");
        if (config[id].cancelled) {
            // cancelled: everyone who paid gets the full amount back, winners included
            if (won[id][msg.sender]) e.proceeds -= e.price;
        } else if (drawExpired(id)) {
            // organizer never ran the draw in time: deposits must not be stuck forever
        } else {
            require(e.phase == Phase.Drawn && !won[id][msg.sender], "no refund");
        }
        refunded[id][msg.sender] = true;
        _pay(msg.sender, e.price);
        emit Refunded(id, msg.sender, e.price);
    }

    /// @notice Holder can't attend: refund under the event's policy, ticket goes to the next on the waitlist.
    function returnTicket(uint256 tokenId) external nonReentrant {
        require(ownerOf(tokenId) == msg.sender && !tickets[tokenId].used, "cannot return");
        uint256 id = tickets[tokenId].eventId;
        Event storage e = events[id];
        Config storage c = config[id];
        require(!c.cancelled, "event cancelled: use claimRefund");
        uint256 bps = c.set ? c.refundBps : 10000;
        require(bps > 0, "no refunds for this event");
        uint256 amount = uint256(e.price) * bps / 10000;
        require(e.proceeds >= amount, "proceeds withdrawn");
        _burn(tokenId);
        e.issued--;
        e.proceeds -= amount;           // the organizer keeps the rest under a partial-refund policy
        refunded[id][msg.sender] = true;
        _pay(msg.sender, amount);
        emit Refunded(id, msg.sender, amount);
        address[] storage o = order[id];
        while (e.waitlistCursor < o.length) {
            address next = o[e.waitlistCursor++];
            if (!refunded[id][next] && !won[id][next]) { _issue(id, next); break; }
        }
    }

    function listForResale(uint256 tokenId, uint256 price) external {
        require(ownerOf(tokenId) == msg.sender && !tickets[tokenId].used, "cannot list");
        require(!config[tickets[tokenId].eventId].cancelled, "event cancelled");
        Event storage e = events[tickets[tokenId].eventId];
        require(price > 0 && price <= uint256(e.price) * e.maxResaleBps / 10000, "above resale cap");
        tickets[tokenId].listPrice = price;
        emit Listed(tokenId, price);
    }

    function buyResale(uint256 tokenId) external payable nonReentrant {
        Ticket storage t = tickets[tokenId];
        require(t.listPrice > 0 && msg.value == t.listPrice && !t.used, "not for sale");
        require(!config[t.eventId].cancelled, "event cancelled");
        address seller = ownerOf(tokenId);
        t.listPrice = 0;
        marketTransfer = true; _transfer(seller, msg.sender, tokenId); marketTransfer = false;
        _pay(seller, msg.value);
        emit Resold(tokenId, seller, msg.sender, msg.value);
    }

    // ---------- Views ----------
    /// @notice True when a fair-draw event passed its draw window without a draw.
    function drawExpired(uint256 id) public view returns (bool) {
        Event storage e = events[id];
        return config[id].mode == 0 && e.phase == Phase.Registration && e.organizer != address(0)
            && block.timestamp > uint256(e.regDeadline) + DRAW_GRACE;
    }
    /// @notice When the organizer may withdraw ticket sales.
    function payoutTime(uint256 id) public view returns (uint256) {
        return startsAt[id] != 0 ? startsAt[id] : uint256(events[id].regDeadline) + PAYOUT_DELAY;
    }
    /// @notice What the ticket holder's wallet signs for a gate code (personal_sign of these bytes).
    function checkInDigest(uint256 tokenId, uint256 deadline) public view returns (bytes32) {
        return keccak256(abi.encode("TicketALot check-in", block.chainid, address(this), tokenId, deadline));
    }
    function getEntrants(uint256 id) external view returns (address[] memory) { return entrants[id]; }
    function getOrder(uint256 id) external view returns (address[] memory) { return order[id]; }

    // ---------- Internals ----------
    function _issue(uint256 id, address to) internal {
        uint256 tokenId = nextTokenId++;
        won[id][to] = true;
        tickets[tokenId] = Ticket(id, false, 0);
        events[id].issued++;
        events[id].proceeds += events[id].price;
        _mint(to, tokenId);
        emit TicketIssued(id, tokenId, to);
    }

    function _pay(address to, uint256 amt) internal { (bool ok,) = to.call{value: amt}(""); require(ok, "pay failed"); }

    /// @dev Block free transfers: only mint, burn, or the capped market are allowed (anti-scalping).
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        require(from == address(0) || to == address(0) || marketTransfer, "transfers only via capped market");
        return super._update(to, tokenId, auth);
    }
}
