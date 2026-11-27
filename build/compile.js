const solc=require('solc'),fs=require('fs'),path=require('path');
const src=fs.readFileSync('../contracts/TicketALot.sol','utf8');
const input={language:'Solidity',sources:{'TicketALot.sol':{content:src}},settings:{optimizer:{enabled:true,runs:200},evmVersion:'paris',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}};
const out=JSON.parse(solc.compile(JSON.stringify(input),{import:p=>({contents:fs.readFileSync(path.join('node_modules',p),'utf8')})}));
(out.errors||[]).forEach(e=>console.log(e.severity,e.formattedMessage.split('\n')[0]));
const c=out.contracts['TicketALot.sol'].TicketALot;
fs.writeFileSync('../web/TicketALot.json',JSON.stringify({abi:c.abi,bytecode:'0x'+c.evm.bytecode.object}));
console.log('bytes',c.evm.bytecode.object.length/2);
