import fs from'node:fs'
import{join}from'node:path'
const U=n=>new Uint8Array(n),I=n=>new Int32Array(n),F=n=>new Float64Array(n),{max,min,sqrt,ceil,floor}=Math,J=Infinity,nums=s=>s.trim().split(/\s+/).map(Number)
function solve(w,h,clues){
let A=w*h,D=max(w,h)+1,K=D<=31?4e6:D<=51?2e7:6e7,W=0,N=0,t=0
let L=clues.map((s,i)=>{
let c=i<h?h:0,a=c?i:i-h,n=c?w:h,r=s.trim()=='0'?[]:nums(s),b=[0]
r.forEach((v,j)=>b.push(b[j]+v+ +(j+1<r.length)))
return{n,r,b,a,c,s:n-b[r.length],x:I(n).map((_,p)=>c?a*w+p:p*w+a),m:F(n).fill(1),v:U(n),p:F(n)}
})
let g=U(A),tr=I(A),Q=new Set,C=U(D),B=I(D),V=F(D),G=F(D),P=F(D*D),M=F(D*D),T=U(D*D),S=F(D),Y=F(A)
let all=()=>L.forEach(l=>Q.add(l)),touch=i=>Q.add(L[i/w|0]).add(L[h+i%w])
function put(i,v){g[i]=v;tr[t++]=i}
function undo(k){while(t>k){let i=tr[--t];g[i]=0;touch(i)}}
function ok({x,r},g){
let j=0,k=0
for(let i of x)if(g[i]==1)k++;else{if(g[i]!=2||k&&r[j++]!=k)return false;k=0}
return (!k||r[j++]==k)&&j==r.length
}
let valid=g=>L.every(l=>ok(l,g))
function line(l,m=0){
let {n,r,b,s,x,c,a,v}=l,k=r.length,d=s+1,z=m>>1,u=0
if(s<0)return 0
for(let p=0;p<n;p++){let e=C[p]=g[x[p]];if(!e)u++;B[p+1]=B[p]+ +(e==2)}
W+=n
if(!u){if(z)v.set(C.subarray(0,n));return m||ok(l,g)}
if(m){S[0]=+!z;for(let p=0;p<n;p++)S[p+1]=z?S[p]+(c?Y[x[p]]:(L[p].v[a]==1?2:-2)-Y[x[p]]):S[p]*(C[p]?1:L[c+p].m[a])}
W+=d*(z?k+1:k*(1+m))
V.fill(z?-J:0,0,d);V[0]=+!z
for(let j=0;j<k+z;j++){let left=z?-J:0
for(let t=0;t<d;t++){let p=b[j]+t,e=p+(r[j]||0),i=j*d+t,can=B[p]==B[e]&&(j+1>=k||C[e]!=1),skip=t&&C[p-1]!=1
if(z){T[i]=+(skip&&left>V[t]);if(!T[i])left=V[t];V[t]=can?left+(S[e]-S[p]):-J}
else{left=V[t]+(skip?left:0);let edge=+can;if(m)M[i]=edge=can?S[e]/S[p]:0;V[t]=P[i]=left*edge}
}}
if(z){if(V[s]==-J)return 0
v.fill(2);for(let j=k,t=s;j||t;)if(T[j*d+t])t--;else{let p=b[--j]+t;v.fill(1,p,p+r[j])}return 1}
let total=0,f=1
for(let t=s;t>=0;t--){if(t<s&&C[n-s+t]==1)f=0;total+=V[t]*f;V[t]=f}
if(!total)return 0
G.fill(0,0,n+1)
for(let j=k;j--;){let right=0
for(let t=d;t--;){let p=b[j]+t,i=j*d+t,e=P[i],a=e?V[t]:0
if(a){let v=e*a;G[p]+=v;G[p+r[j]]-=v}
V[t]=right=(m?a*M[i]:a)+(C[p]!=1?right:0)
}}
f=0
for(let p=0;p<n;p++){let i=x[p];f+=G[p];if(g[i])continue
let q=f/total
if(m){q=max(1e-12,min(1-1e-12,q));l.m[p]=sqrt(l.m[p]*max(.001,min(1e3,q/((1-q)*L[c+p].m[a]))))}
else{l.p[p]=q;if(f==0||f==total){put(i,f?1:2);Q.add(L[c+p])}}}
return 1
}
function prop(end){for(let l of Q){if(W>=end)break;Q.delete(l);if(!line(l))return 0}return 1}
function beliefs(s,end){while(s--&&W<end)for(let l of L)line(l,1)}
function each(fn){for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++)fn(i,x,y,L[y],L[h+x])}
function repair(end){
let mark=t,rd=U(h).fill(1),cd=U(w).fill(1),old=U(w),img=U(A),free=U(A),def
each((i,x,y,r,c)=>{let o=r.m[x]*c.m[y];Y[i]=(o-1)/(o+1)})
for(let it=0;it<=100&&W<end;it++){
for(let y=0;y<h;y++)if(rd[y]){rd[y]=0;let l=L[y];old.set(l.v);if(!line(l,2))return
for(let x=0;x<w;x++)if(old[x]!=l.v[x])cd[x]=1}
for(let x=0;x<w;x++)if(cd[x]){cd[x]=0;if(!line(L[h+x],2))return}
let d=[];W+=A
each((i,x,y,r,c)=>{let k=c.v[y];if(r.v[x]!=k){d.push(i);Y[i]+=k==1?.6:-.6;rd[y]=cd[x]=1}})
if(!def||d.length<=def.length){def=d;for(let y=0;y<h;y++)img.set(L[y].v,y*w);if(!d.length)return valid(img)?img:null}
if(it==24||it==100)for(let r of [4,9,15]){
if(W>=end||N>=6e4)return
free.fill(0)
for(let i of def){let x=i%w,y=i/w|0
for(let j=max(0,y-r);j<min(h,y+r+1);j++)free.fill(1,j*w+max(0,x-r),j*w+min(w,x+r+1))}
W+=A+def.length*(2*r+1)
for(let i=0;i<A;i++)if(!g[i]&&!free[i])put(i,img[i])
if(t!=mark){let a=search(min(end,W+15e5),0);if(a)return a;undo(mark)}
}}
}
function search(end,b){
let stack=[],pol=b?t+ceil((A-t)/3):J
all()
for(let step=0;W<end&&N<6e4;step++){N++
if(prop(end)){if(t==A){if(valid(g))return g}
else if(W<end){if(b&&step%8==0)beliefs(2,end)
if(W>=end)break
if(t>=pol){pol=J;let a=repair(min(end,W+floor(K/10)));if(a)return a;all();continue}
let cell=-1,v=1,best=-1;W+=A
each((i,x,y,r,c)=>{if(!g[i]){let a=r.p[x],b=c.p[y],f=a*b*r.m[x]*c.m[y],e=(1-a)*(1-b),o=f>e?f/e:e/f
if(o>best){cell=i;best=o;v=f>e?1:2}}})
stack.push([t,cell,3-v]);put(cell,v);touch(cell);continue
}else break}
if(!stack.length)break
let [k,i,v]=stack.pop();undo(k);put(i,v);touch(i)
}}
all()
let good=prop(K),root=t
if(t==A){if(!valid(g))undo(0);return g}
if(!good)return g
if(A-t<=100){let a=search(min(K,W+2e5),0);if(a)return a;undo(root)}
beliefs(60,K)
let a=repair(min(K,W+floor(K/7)))||search(K,1)
if(a)return a
if(t==A&&!valid(g))undo(root)
return g
}
let env=process.env,input=env.MAKEFUN_INPUT_DIR??'/input',out=env.MAKEFUN_OUTPUT_DIR??'/output'
let ps=fs.readdirSync(input,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort().map(id=>{
let [size,...c]=fs.readFileSync(join(input,id,'puzzle.txt'),'utf8').trim().split(/\r?\n/),[w,h]=nums(size)
return{id,w,h,c,a:w*h}
})
for(let {id,w,h,c} of ps.sort((a,b)=>a.a-b.a)){
let g=solve(w,h,c),s='',dir=join(out,id)
for(let i=0;i<w*h;i++){s+=g[i]==1?'#':'.';if((i+1)%w==0)s+='\n'}
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(join(dir,'solution.txt'),s)
}
