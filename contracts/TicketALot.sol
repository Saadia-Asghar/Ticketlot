// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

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

    constructor() ERC721("Ticket-a-Lot Ticket", "TAL") {}

    modifier onlyOrganizer(uint256 id) { require(msg.sender == events[id].organizer, "not organizer"); _; }

    // ---------- Organizer ----------
    function createEvent(string calldata name, uint32 capacity, uint96 price, uint16 maxResaleBps,
                         uint64 regDeadline, bytes32 seedCommit) external returns (uint256 id) {
        require(capacity > 0 && maxResaleBps >= 10000 && regDeadline > block.timestamp, "bad params");
        id = ++eventCount;
        Event storage e = events[id];
        e.organizer = msg.sender; e.name = name; e.capacity = capacity; e.price = price;
        e.maxResaleBps = maxResaleBps; e.regDeadline = regDeadline; e.seedCommit = seedCommit;
        emit EventCreated(id, msg.sender, name, capacity, price, seedCommit);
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

    function checkIn(uint256 tokenId) external onlyOrganizer(tickets[tokenId].eventId) {
        require(!tickets[tokenId].used, "already used");
        _requireOwned(tokenId);
        tickets[tokenId].used = true;
        tickets[tokenId].listPrice = 0;
        emit CheckedIn(tickets[tokenId].eventId, tokenId);
    }

    function withdrawProceeds(uint256 id) external onlyOrganizer(id) nonReentrant {
        uint256 amt = events[id].proceeds; events[id].proceeds = 0;
        _pay(msg.sender, amt);
    }

    // ---------- Participants ----------
    function register(uint256 id) external payable {
        Event storage e = events[id];
        require(e.organizer != address(0) && e.phase == Phase.Registration && block.timestamp <= e.regDeadline, "closed");
        require(!registered[id][msg.sender], "one entry per wallet");
        require(msg.value == e.price, "wrong deposit");
        registered[id][msg.sender] = true;
        entrants[id].push(msg.sender);
        emit Registered(id, msg.sender);
    }

    /// @notice Non-winners (and flagged) pull their deposit back.
    function claimRefund(uint256 id) external nonReentrant {
        require(events[id].phase == Phase.Drawn, "not drawn");
        require(registered[id][msg.sender] && !won[id][msg.sender] && !refunded[id][msg.sender], "no refund");
        refunded[id][msg.sender] = true;
        _pay(msg.sender, events[id].price);
        emit Refunded(id, msg.sender, events[id].price);
    }

    /// @notice Winner can't attend → full refund, ticket goes to next on the waitlist.
    function returnTicket(uint256 tokenId) external nonReentrant {
        require(ownerOf(tokenId) == msg.sender && !tickets[tokenId].used, "cannot return");
        uint256 id = tickets[tokenId].eventId;
        Event storage e = events[id];
        require(e.proceeds >= e.price, "proceeds withdrawn");
        _burn(tokenId);
        e.issued--;
        e.proceeds -= e.price;
        refunded[id][msg.sender] = true;
        _pay(msg.sender, e.price);
        emit Refunded(id, msg.sender, e.price);
        address[] storage o = order[id];
        while (e.waitlistCursor < o.length) {
            address next = o[e.waitlistCursor++];
            if (!refunded[id][next] && !won[id][next]) { _issue(id, next); break; }
        }
    }

    function listForResale(uint256 tokenId, uint256 price) external {
        require(ownerOf(tokenId) == msg.sender && !tickets[tokenId].used, "cannot list");
        Event storage e = events[tickets[tokenId].eventId];
        require(price > 0 && price <= uint256(e.price) * e.maxResaleBps / 10000, "above resale cap");
        tickets[tokenId].listPrice = price;
        emit Listed(tokenId, price);
    }

    function buyResale(uint256 tokenId) external payable nonReentrant {
        Ticket storage t = tickets[tokenId];
        require(t.listPrice > 0 && msg.value == t.listPrice && !t.used, "not for sale");
        address seller = ownerOf(tokenId);
        t.listPrice = 0;
        marketTransfer = true; _transfer(seller, msg.sender, tokenId); marketTransfer = false;
        _pay(seller, msg.value);
        emit Resold(tokenId, seller, msg.sender, msg.value);
    }

    // ---------- Views ----------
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
