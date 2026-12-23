/** Shared by every full-picture pass. `v` runs 0 to 1 from the top left of the photo. */
export const pictureVert = `#version 300 es
in vec2 a; out vec2 v; uniform vec4 box; uniform float flip;
void main(){ v=a; vec2 c=box.xy+a*box.zw; gl_Position=vec4(c.x*2.-1.,(c.y*2.-1.)*flip,0.,1.); }`;

/** Dirt and water, one step at a time. R washed, G wet, B dirty run-off, A foam. */
export const stateFrag = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D state,noise; uniform vec2 size,brush; uniform vec4 jet[16]; uniform int count;
uniform float rate,t,fall,sweep,write; uniform vec4 loss;
float N(vec2 p){return texture(noise,p/256.).r;}
void main(){
  vec2 p=v*size; vec4 c=texture(state,v);
  // Run-off finds its own narrow channels and wanders as it goes down
  float lane=smoothstep(.5,.72,N(vec2(p.x*1.15,p.y*.08)));
  vec2 up=vec2((N(p*.9)-.5)*fall*1.6,-fall)/size;
  vec4 a=texture(state,v+up); a*=step(0.,v.y+up.y);
  float g=max(c.g-loss.x,a.g>.35?a.g-mix(.3,loss.y,lane):0.);
  float b=max(c.b-loss.z,a.g>.3?a.b-mix(.25,loss.y,lane):0.);
  float f=c.a-loss.w, hit=0.;
  float edge=(N(p*.75)-.5)*mix(.5,.14,write);
  for(int i=0;i<16;i++){
    if(i>=count)break;
    vec2 d=p-jet[i].xy, k=vec2(cos(jet[i].z),sin(jet[i].z));
    float along=dot(d,k), across=dot(d,vec2(-k.y,k.x));
    if(abs(along)>brush.x*1.5||abs(across)>max(brush.x,brush.y)*1.5)continue;
    float teeth=texture(noise,vec2(along*.03,t*1.7+float(i)*.13)).g;
    float w=write>.5?smoothstep(1.05,.6,length(d)/brush.x+edge)
      :smoothstep(1.,.74,abs(along)/brush.x+edge)*smoothstep(1.,.2,abs(across)/brush.y+edge+(teeth-.5)*.22)*(.75+.5*teeth);
    hit+=w*jet[i].w; f=max(f,w*.95); g=max(g,smoothstep(.02,.4,w));
  }
  float r=min(1.,c.r+hit*rate);
  b=max(b,min(1.,(r-c.r)*2.4)*(1.-write*.6));
  float front=sweep+(N(vec2(p.x*.3,3.))-.5)*.2;
  if(v.y<front){ float near=1.-clamp((front-v.y)*5.,0.,1.); r=1.; g=max(g,near>0.?1.:g); f=max(f,near); b*=.8; }
  o=vec4(r,g,b,f);
}`;

export const pictureFrag = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D before,after,state,noise; uniform vec4 crop; uniform vec2 size; uniform vec3 mud;
uniform float t,peek,radius,write,calm;
vec4 T(vec2 p){return texture(noise,p/256.);}
void main(){
  vec2 p=v*size; vec4 s=texture(state,v);
  float live=1.-peek;
  float grain=T(p*.62).r*.6+T(p*1.05+37.).g*.4;
  float hold=mix(mix(.1,.74,grain),mix(.3,.5,grain),write);
  float clean=smoothstep(hold-.12,hold+.12,s.r)*live;
  // Dries in patches rather than all at once
  float patchy=T(p*.8+91.).r*.5;
  float wet=smoothstep(patchy*.9,patchy*.9+.4,s.g)*live;
  vec2 rip=vec2(T(p*.55+vec2(0.,-t*48.)).g,T(p*.55+vec2(53.,-t*40.)).g)-.5;
  vec2 bend=rip*(s.a*7.+wet*smoothstep(.55,1.,s.g)*3.)*live*calm;
  vec2 q=crop.xy+(p+bend)/size*crop.zw;
  vec3 old=texture(before,q).rgb, now=texture(after,q).rgb;
  vec3 col=mix(old,now,clean);
  // The dirt has a little thickness: light on one lip of the cut, shade on the other
  float lip=clamp((dFdx(clean)+dFdy(clean))*1.5,-1.,1.);
  col*=1.-max(lip,0.)*.3; col+=max(-lip,0.)*.12;
  float grey=dot(col,vec3(.3,.59,.11));
  vec3 damp=mix(vec3(grey),col,1.18)*mix(.68,mix(.76,.95,smoothstep(.35,.75,grey)),clean);
  col=mix(col,damp,wet*mix(.95,.75,clean));
  col=mix(col,mud,smoothstep(.05,.8,s.b)*live*(.32+.3*T(vec2(p.x*1.1,p.y*.2-t*20.)).g));
  float film=wet*smoothstep(.35,1.,s.g);
  // Water running down catches the sky in soft streaks
  float run=T(vec2(p.x*1.1+rip.x*9.,p.y*.17-t*22.)).g*T(vec2(p.x*.45+80.,p.y*.12-t*13.)).r;
  float glint=smoothstep(.3,.62,run)*film;
  col+=vec3(.86,.95,1.)*(glint*.3*calm+film*.04);
  float froth=s.a*live*smoothstep(.0,1.,T(p*vec2(1.3,.5)+vec2(t*170.,t*-230.)).g*.6+T(p*.35+vec2(t*-60.,t*90.)).r*.5);
  col=mix(col,vec3(.96,.985,1.),froth*.62*calm);
  vec2 e=abs(p-size*.5)-size*.5+radius;
  float cover=radius>0.?clamp(.5-(length(max(e,0.))+min(max(e.x,e.y),0.)-radius)*1.2,0.,1.):1.;
  o=vec4(col*cover,cover);
}`;

/** Flat strips over the photo: the fan of water and the lance's soft shadow. */
export const stripVert = `#version 300 es
in vec4 a; out vec2 v; out vec2 at; uniform vec4 view;
void main(){ v=a.zw; at=a.xy; vec2 c=(a.xy+view.xy)/view.zw; gl_Position=vec4(c.x*2.-1.,1.-c.y*2.,0.,1.); }`;
export const stripFrag = `#version 300 es
precision highp float;
in vec2 v; in vec2 at; out vec4 o;
uniform sampler2D noise; uniform vec2 size; uniform float t,power,shade;
void main(){
  if(shade>.5){
    if(at.x<0.||at.y<0.||at.x>size.x||at.y>size.y)discard;
    float d=1.-abs(v.x); o=vec4(.01,.04,.09,1.)*smoothstep(0.,1.,d)*mix(.42,.12,v.y)*power; o.rgb*=o.a>0.?1.:0.; return;
  }
  float threads=texture(noise,vec2(v.x*.16,v.y*.05-t*5.)).g;
  float fine=texture(noise,vec2(v.x*.42+.3,v.y*.09-t*7.)).g;
  float side=smoothstep(1.,.62,abs(v.x)+(threads-.5)*.35);
  float k=side*(.2+.95*smoothstep(.36,.72,threads*.55+fine*.45))*mix(.95,.5,v.y)*power;
  o=vec4(vec3(.93,.975,1.)*k,k);
}`;

export const dropVert = `#version 300 es
in vec4 a; in vec4 color; in vec3 look; out vec4 c; out vec3 k; uniform vec4 view; uniform float dpr;
void main(){ vec2 q=(a.xy+view.xy)/view.zw; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.); gl_PointSize=max(1.,a.z*dpr); c=color; k=vec3(cos(a.w),sin(a.w),look.x); }`;
export const dropFrag = `#version 300 es
precision mediump float;
in vec4 c; in vec3 k; out vec4 o;
void main(){
  vec2 p=gl_PointCoord*2.-1.; p=vec2(dot(p,k.xy),dot(p,vec2(-k.y,k.x)));
  float d,m;
  if(k.z<0.){ d=length(p); m=(1.-d)*(1.-d)*step(d,1.); }          // mist
  else { p.y*=1.+k.z*2.6; d=length(p); m=smoothstep(1.,.55,d); }    // drop or fleck
  o=vec4(c.rgb,1.)*c.a*m;
}`;

/** The lance, in the same pixel space as the photo with z towards the viewer. */
export const lanceVert = `#version 300 es
in vec3 a; in vec3 n; in vec4 color; out vec3 N,P; out vec4 c; uniform vec4 view; uniform vec3 eye;
void main(){
  float s=eye.z/max(eye.z-a.z,eye.z*.12); vec2 q=(eye.xy+(a.xy-eye.xy)*s+view.xy)/view.zw;
  N=n; P=a; c=color; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,1.-a.z/eye.z*1.8,1.);
}`;
export const lanceFrag = `#version 300 es
precision highp float;
in vec3 N,P; in vec4 c; out vec4 o; uniform vec3 eye;
void main(){
  vec3 n=normalize(N), e=normalize(eye-P), l=normalize(vec3(-.55,-.7,.62));
  float d=max(dot(n,l),0.), s=pow(max(dot(n,normalize(l+e)),0.),mix(14.,70.,c.a));
  float rim=pow(1.-max(dot(n,e),0.),3.);
  vec3 col=c.rgb*(.34+.85*d)+vec3(1.,.98,.94)*s*mix(.22,.85,c.a)+vec3(.35,.6,.8)*rim*.32;
  o=vec4(col,1.);
}`;
