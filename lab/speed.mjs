import { pathToFileURL } from 'node:url'; import fs from 'node:fs';
const K='C:/Users/Papal/claude-tools/', ort=await import(pathToFileURL(K+'pkg/ort/node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'));
const D=K+'pkg/ort/node_modules/onnxruntime-web/dist/'; ort.env.wasm.wasmPaths={mjs:pathToFileURL(D+'ort-wasm-simd-threaded.mjs').href}; ort.env.wasm.wasmBinary=fs.readFileSync(D+'ort-wasm-simd-threaded.wasm').buffer; ort.env.wasm.numThreads=+process.argv[2]||4; ort.env.logLevel='error';
const M=K+'models/';
async function run(name,file,feeds,opt={}){ let t=performance.now(); const s=await ort.InferenceSession.create(new Uint8Array(fs.readFileSync(M+file)),{executionProviders:['wasm'],graphOptimizationLevel:'all',...opt}); console.log(name,'load',(performance.now()-t|0)+'ms','in',s.inputNames,'out',s.outputNames);
 for(const f of feeds){ t=performance.now(); const o=await s.run(f(s)); console.log('  ',Object.values(f(s))[0].dims.join('x'),(performance.now()-t|0)+'ms',Object.entries(o).map(([k,v])=>k+':'+v.dims.join('x')+':'+v.type).join(' ')); } await s.release(); }
const r=(...d)=>new ort.Tensor('float32',Float32Array.from({length:d.reduce((a,b)=>a*b)},()=>Math.random()-.5),d);
const w=process.argv[3];
if(!w||w=='seg') await run('seg','pp-mobileseg-b/pp-mobileseg-base.onnx',[s=>({[s.inputNames[0]]:r(1,3,512,512)}),s=>({[s.inputNames[0]]:r(1,3,512,512)})]);
if(!w||w=='dav2') await run('dav2','dav2-metric-indoor-s/model.onnx',[s=>({[s.inputNames[0]]:r(1,3,210,280)}),s=>({[s.inputNames[0]]:r(1,3,392,518)})]);
if(!w||w=='da3') await run('da3','da3-small/model.onnx',[s=>({[s.inputNames[0]]:r(1,1,3,280,364)})],{externalData:[{path:'model.onnx_data',data:new Uint8Array(fs.readFileSync(M+'da3-small/model.onnx_data'))}]});
process.exit(0);