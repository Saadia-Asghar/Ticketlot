const solc=require('solc'),fs=require('fs'),path=require('path');
const src=fs.readFileSync('../contracts/FairDrop.sol','utf8');
const input={language:'Solidity',sources:{'FairDrop.sol':{content:src}},settings:{optimizer:{enabled:true,runs:200},evmVersion:'paris',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}};
const out=JSON.parse(solc.compile(JSON.stringify(input),{import:p=>({contents:fs.readFileSync(path.join('node_modules',p),'utf8')})}));
(out.errors||[]).forEach(e=>console.log(e.severity,e.formattedMessage.split('\n')[0]));
const c=out.contracts['FairDrop.sol'].FairDrop;
fs.writeFileSync('../web/FairDrop.json',JSON.stringify({abi:c.abi,bytecode:'0x'+c.evm.bytecode.object}));
console.log('bytes',c.evm.bytecode.object.length/2);
