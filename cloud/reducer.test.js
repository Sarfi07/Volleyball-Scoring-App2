const test=require('node:test'),assert=require('node:assert/strict'),{reduce}=require('./reducer'),{initial}=require('../engine');
test('scorer can score but cannot reset',()=>{let h=reduce([initial()],'point',0,'scorer');assert.equal(h.at(-1).points[0],1);assert.throws(()=>reduce(h,'reset',{},'scorer'))});
test('graphics cannot score; viewer cannot mutate',()=>{assert.throws(()=>reduce([initial()],'point',0,'graphics'));assert.throws(()=>reduce([initial()],'graphic','hide','viewer'))});
test('expired timeout permits scoring',()=>{let s=initial();s.timeout={team:0,end:0};assert.equal(reduce([s],'point',1,'scorer').at(-1).points[1],1)});
