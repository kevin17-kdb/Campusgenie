import test from "node:test";
import assert from "node:assert/strict";
import {listModels,summarize} from "./src/ollama.js";

test("discover models and generate only with evidence", async t=>{
  const item={question:"Library hours?",sources:[{excerpt:"Open at 9."}]};
  const fetchMock=t.mock.method(globalThis,"fetch",async (url,options)=>{
    if(url==="http://127.0.0.1:11434/api/tags")
      return Response.json({models:[{name:"local:3b"},{name:"remote:cloud"}]});
    assert.equal(url,"http://127.0.0.1:11434/api/chat");
    const request=JSON.parse(options.body);
    assert.equal(request.stream,false);
    assert.equal(request.model,"local:3b");
    assert.equal(JSON.parse(request.messages[1].content).evidence[0].text,"Open at 9.");
    return Response.json({message:{content:"At 9 [1]"}});
  });
  assert.deepEqual(await listModels(),["local:3b"]);
  assert.equal((await summarize(item,"local:3b")).answer,"At 9 [1]");
  await summarize({...item,sources:[]},"local:3b");
  assert.equal(fetchMock.mock.callCount(),2);
});

test("reject unsupported citation numbers",async t=>{
  t.mock.method(globalThis,"fetch",async()=>Response.json({message:{content:"At noon [8]"}}));
  await assert.rejects(summarize({question:"Hours?",sources:[{excerpt:"Open at 9."}]},"local:3b"),/citations/);
});
