import{c as e,g as t,h as n,i as r,n as i}from"./http-CaawfGso.js";import{d as a}from"./fechas-DR6YPs8l.js";var o=i(async(n,i)=>{let o=a.safeParse(await i.json().catch(()=>null));if(!o.success)return r(422,`Ese cambio no es válido`);try{return t(n,o.data),Response.json({ok:!0})}catch(t){if(t instanceof e)return r(409,t.message);throw t}}),s=i((e,t)=>{let r=new TextEncoder,i=()=>{};return new Response(new ReadableStream({start(a){let o=e=>{try{a.enqueue(r.encode(e))}catch{i()}},s=n(e,()=>o(`data: cambio

`)),c=setInterval(()=>o(`: sigo aquí

`),25e3);i=()=>{s(),clearInterval(c)},t.signal.addEventListener(`abort`,()=>{i();try{a.close()}catch{}}),o(`: conectado

`)},cancel:()=>i()}),{headers:{"content-type":`text/event-stream`,"cache-control":`no-cache, no-transform`}})});export{s as GET,o as POST};