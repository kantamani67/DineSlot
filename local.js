import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {api} from './server.js'
import {pathToFileURL} from 'node:url'

export function database(path){
  const db = new DatabaseSync(path)
  db.exec(readFileSync('drizzle/0000_reservations.sql','utf8'))
  function prepare(sql,args=[]){
    const statement=db.prepare(sql)
    return {bind:(...values)=>prepare(sql,values),all:()=>({results:statement.all(...args)}),
      run:()=>({meta:statement.run(...args)})}
  }
  return {prepare}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const db=database('dining.sqlite')
  createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost')
      if(url.pathname==='/') return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(readFileSync('index.html'))
      const request=new Request(url,{method:req.method,...(req.method==='POST'?{body:req,duplex:'half'}:{})})
      const result=await api(request,db)
      res.writeHead(result.status,Object.fromEntries(result.headers)).end(await result.text())
    }catch{ res.writeHead(500).end() }
  }).listen(Number(process.env.PORT||3000),'0.0.0.0')
}
