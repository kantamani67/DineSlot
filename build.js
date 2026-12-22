import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
mkdirSync('dist/server',{recursive:true})
const html=JSON.stringify(readFileSync('index.html','utf8'))
writeFileSync('dist/server/index.js',readFileSync('server.js','utf8')+
  '\nconst html='+html+'\nexport default {fetch(req,env){return new URL(req.url).pathname==="/"?new Response(html,{headers:{"content-type":"text/html;charset=utf-8"}}):api(req,env.DB)}}')
