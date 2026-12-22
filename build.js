import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
mkdirSync('dist/server',{recursive:true})
const pages = {'/':readFileSync('index.html','utf8'),'/demo':readFileSync('demo.html','utf8')}
writeFileSync('dist/server/index.js',readFileSync('server.js','utf8')+
  '\nconst pages='+JSON.stringify(pages)+`
export default {fetch(req,env){
  const path=new URL(req.url).pathname
  if(Object.hasOwn(pages,path))return new Response(pages[path],{headers:{
    "content-type":"text/html;charset=utf-8","cache-control":"no-store","referrer-policy":"same-origin"
  }})
  return api(req,env.DB,env)
}}`)
