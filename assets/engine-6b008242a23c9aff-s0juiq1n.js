import{Bn as e,Dn as t,En as n,Ln as r,Lr as i,Mn as a,Pn as o,Qt as s,Rn as c,Rr as l,Vn as u,Yr as d,cr as f,ft as p,gt as m,li as h,lt as ee,nt as te,on as g,ot as ne,pi as _,q as re,sn as ie,yn as ae,zn as oe}from"./engine-3a1130426e1c872d-17ON9oY3.js";import{u as se}from"./engine-6bbf6e170a741f1b-DoUxPA6e.js";import{S as ce,a as le,s as ue}from"./engine-a7b55f4c9ddccff9-CpHvIXwv.js";import{c as de}from"./engine-8f2a5b60c9dec268-CM-MPIhi.js";var fe=`
struct SdfRealInterval { lo: f32, hi: f32, valid: u32 }
struct SdfIntervalVector { axis: array<SdfRealInterval,3> }
struct SdfSurfaceRay {
 originLo: vec3u, originHi: vec3u,
 directionLo: vec3u, directionHi: vec3u,
 tRange: vec2u, valid: u32
}
`,pe=e=>` let aCount=select(2u,1u,bitcast<u32>(a.lo)==bitcast<u32>(a.hi));
 let bCount=select(2u,1u,bitcast<u32>(b.lo)==bitcast<u32>(b.hi));
 var result:SdfRealInterval;
 for(var i=0u;i<aCount;i++){for(var j=0u;j<bCount;j++){
  let value=sdfInterval${e}Endpoint(select(a.lo,a.hi,i!=0u),select(b.lo,b.hi,j!=0u));
  if((i|j)==0u){result=value;}else{
   result.lo=min(result.lo,value.lo);result.hi=max(result.hi,value.hi);result.valid&=value.valid;
  }
 }}
 return result;`,me=`fn sdfIntervalInvalid() -> SdfRealInterval { return SdfRealInterval(0,0,0u); }
fn sdfIntervalZero() -> SdfRealInterval { return SdfRealInterval(0,0,1u); }
fn sdfSurfaceBitsUsable(bits:u32) -> bool {
 let magnitude=bits&0x7fffffffu;
 return magnitude==0u || (magnitude>=0x00800000u && magnitude<=0x7f7fffffu);
}
fn sdfIntervalRaw(lo:u32,hi:u32) -> SdfRealInterval {
 if(!sdfSurfaceBitsUsable(lo) || !sdfSurfaceBitsUsable(hi)){return sdfIntervalInvalid();}
 let a=bitcast<f32>(lo);let b=bitcast<f32>(hi);
 if(a>b){return sdfIntervalInvalid();}
 return SdfRealInterval(a,b,1u);
}
fn sdfIntervalPoint(bits:u32) -> SdfRealInterval { return sdfIntervalRaw(bits,bits); }
fn sdfIntervalNegate(a:SdfRealInterval) -> SdfRealInterval {
 return SdfRealInterval(-a.hi,-a.lo,a.valid);
}
// Integer-observed rounding boundaries prevent expression reassociation across
// primitive operations. A zero/subnormal result includes permitted FTZ and the
// division accuracy fringe at the minimum normal. No subnormal endpoint is used.
fn sdfIntervalOutward(value:f32,steps:u32) -> SdfRealInterval {
 let bits=bitcast<u32>(value);let magnitude=bits&0x7fffffffu;
 if(magnitude<=0x00800008u){
  // A normal rounded result may itself be eight minimum ULP above the
  // normal boundary. Include its permitted division-error fringe as well.
  return SdfRealInterval(bitcast<f32>(0x80800010u),bitcast<f32>(0x00800010u),1u);
 }
 if(magnitude>0x7f7ffff0u){return sdfIntervalInvalid();}
 if((bits&0x80000000u)==0u){
  return SdfRealInterval(bitcast<f32>(bits-steps),bitcast<f32>(bits+steps),1u);
 }
 return SdfRealInterval(bitcast<f32>(bits+steps),bitcast<f32>(bits-steps),1u);
}
// Try an exact normal/zero dyadic point without evaluating a floating operator.
// A failed exact attempt still takes the existing outward arithmetic path.
fn sdfIntervalTryExactMagnitude(magnitude:u32,commonExponent:u32,sign:u32) -> u32 {
 if(magnitude==0u){return 0u;}
 let leading=31u-countLeadingZeros(magnitude);
 let exponent=i32(commonExponent)+i32(leading)-23;
 if(exponent<1 || exponent>254){return 0x7f800000u;}
 var mantissa=magnitude;
 if(leading>23u){
  let shift=leading-23u;
  if((magnitude&((1u<<shift)-1u))!=0u){return 0x7f800000u;}
  mantissa=magnitude>>shift;
 }else{mantissa=magnitude<<(23u-leading);}
 return sign|(u32(exponent)<<23u)|(mantissa&0x7fffffu);
}
fn sdfIntervalTryExactSum(a:u32,b:u32) -> u32 {
 if((a&0x7fffffffu)==0u){return b;}
 if((b&0x7fffffffu)==0u){return a;}
 let ae=(a>>23u)&255u;let be=(b>>23u)&255u;
 var minimumExponent=min(ae,be);
 var am=(a&0x7fffffu)|0x800000u;
 var bm=(b&0x7fffffu)|0x800000u;
 if(max(ae,be)-minimumExponent<=7u){
  // Preserve the narrow alignment: its unsigned sum is below 2^32.
  am<<=ae-minimumExponent;bm<<=be-minimumExponent;
 }else{
  // Strip only exact powers of two from each nonzero 24-bit significand.
  let aTrailing=countTrailingZeros(am);let bTrailing=countTrailingZeros(bm);
  am>>=aTrailing;bm>>=bTrailing;
  let aExponent=ae+aTrailing;let bExponent=be+bTrailing;
  minimumExponent=min(aExponent,bExponent);
  let aShift=aExponent-minimumExponent;let bShift=bExponent-minimumExponent;
  if(aShift>=32u || bShift>=32u){return 0x7f800000u;}
  if(am>(0xffffffffu>>aShift) || bm>(0xffffffffu>>bShift)){return 0x7f800000u;}
  am<<=aShift;bm<<=bShift;
  if(((a^b)&0x80000000u)==0u && am>0xffffffffu-bm){return 0x7f800000u;}
 }
 var magnitude=0u;var sign=a&0x80000000u;
 if(((a^b)&0x80000000u)==0u){magnitude=am+bm;}
 else if(am>=bm){magnitude=am-bm;}
 else{magnitude=bm-am;sign=b&0x80000000u;}
 return sdfIntervalTryExactMagnitude(magnitude,minimumExponent,sign);
}
fn sdfIntervalTryExactScale(bits:u32,exponent:i32,sign:u32) -> u32 {
 if(exponent<1 || exponent>254){return 0x7f800000u;}
 return sign|(u32(exponent)<<23u)|(bits&0x7fffffu);
}
fn sdfIntervalSumEndpoint(a:f32,b:f32) -> SdfRealInterval {
 let ab=bitcast<u32>(a);let bb=bitcast<u32>(b);
 if(!sdfSurfaceBitsUsable(ab) || !sdfSurfaceBitsUsable(bb)){return sdfIntervalInvalid();}
 // Reject before evaluating an expression that could overflow under finite math.
 if((ab&0x7fffffffu)>0x7e800000u ||
    (bb&0x7fffffffu)>0x7e800000u){return sdfIntervalInvalid();}
 let exact=sdfIntervalTryExactSum(ab,bb);
 if(exact!=0x7f800000u){let value=bitcast<f32>(exact);return SdfRealInterval(value,value,1u);}
 return sdfIntervalOutward(a+b,2u);
}
fn sdfIntervalAdd(a:SdfRealInterval,b:SdfRealInterval) -> SdfRealInterval {
 if(a.valid==0u || b.valid==0u){return sdfIntervalInvalid();}
 if(a.lo==0 && a.hi==0){return b;}
 if(b.lo==0 && b.hi==0){return a;}
 let count=select(2u,1u,bitcast<u32>(a.lo)==bitcast<u32>(a.hi) && bitcast<u32>(b.lo)==bitcast<u32>(b.hi));
 var result:SdfRealInterval;
 for(var i=0u;i<count;i++){
  let value=sdfIntervalSumEndpoint(select(a.lo,a.hi,i!=0u),select(b.lo,b.hi,i!=0u));
  if(i==0u){result=value;}else{result.hi=value.hi;result.valid&=value.valid;}
 }
 return result;
}
fn sdfIntervalSubtract(a:SdfRealInterval,b:SdfRealInterval) -> SdfRealInterval {
 if(a.valid==0u || b.valid==0u){return sdfIntervalInvalid();}
 if(a.lo==a.hi && b.lo==b.hi && a.lo==b.lo){return sdfIntervalZero();}
 return sdfIntervalAdd(a,sdfIntervalNegate(b));
}
fn sdfSurfaceExponent(bits:u32) -> i32 { return i32((bits>>23u)&255u)-127; }
fn sdfIntervalProductEndpoint(a:f32,b:f32) -> SdfRealInterval {
 let ab=bitcast<u32>(a);let bb=bitcast<u32>(b);
 if(!sdfSurfaceBitsUsable(ab) || !sdfSurfaceBitsUsable(bb)){return sdfIntervalInvalid();}
 if(a==0 || b==0){return sdfIntervalZero();}
 if(sdfSurfaceExponent(bitcast<u32>(a))+sdfSurfaceExponent(bitcast<u32>(b))>125){return sdfIntervalInvalid();}
 let ap=(ab&0x7fffffu)==0u;let bp=(bb&0x7fffffu)==0u;
 if(ap || bp){
  let exponent=i32((ab>>23u)&255u)+i32((bb>>23u)&255u)-127;
  let exact=sdfIntervalTryExactScale(select(ab,bb,ap),exponent,(ab^bb)&0x80000000u);
  if(exact!=0x7f800000u){let value=bitcast<f32>(exact);return SdfRealInterval(value,value,1u);}
 }
 return sdfIntervalOutward(a*b,2u);
}
fn sdfIntervalQuotientEndpoint(a:f32,b:f32) -> SdfRealInterval {
 let ab=bitcast<u32>(a);let bb=bitcast<u32>(b);let bm=bb&0x7fffffffu;
 if(!sdfSurfaceBitsUsable(ab) || !sdfSurfaceBitsUsable(bb)){return sdfIntervalInvalid();}
 // WGSL division has bounded accuracy only over this denominator domain.
 if(bm<0x00800000u || bm>0x7e800000u){return sdfIntervalInvalid();}
 if(a==0){return sdfIntervalZero();}
 if(sdfSurfaceExponent(ab)-sdfSurfaceExponent(bb)>125){return sdfIntervalInvalid();}
 if((bb&0x7fffffu)==0u){
  let exponent=i32((ab>>23u)&255u)-i32((bb>>23u)&255u)+127;
  let exact=sdfIntervalTryExactScale(ab,exponent,(ab^bb)&0x80000000u);
  if(exact!=0x7f800000u){let value=bitcast<f32>(exact);return SdfRealInterval(value,value,1u);}
 }
 // Eight adjacent values cover 2.5 ULP even across a binade boundary.
 return sdfIntervalOutward(a/b,8u);
}
fn sdfIntervalMultiply(a:SdfRealInterval,b:SdfRealInterval) -> SdfRealInterval {
 if(a.valid==0u || b.valid==0u){return sdfIntervalInvalid();}
${pe(`Product`)}
}
fn sdfIntervalDivide(a:SdfRealInterval,b:SdfRealInterval) -> SdfRealInterval {
 if(a.valid==0u || b.valid==0u || (b.lo<=0 && b.hi>=0)){return sdfIntervalInvalid();}
${pe(`Quotient`)}
}
fn sdfIntervalVector(lo:vec3u,hi:vec3u) -> SdfIntervalVector {
 var v:SdfIntervalVector;
 for(var i=0u;i<3u;i++){v.axis[i]=sdfIntervalRaw(lo[i],hi[i]);}
 return v;
}
fn sdfIntervalVectorValid(v:SdfIntervalVector) -> bool {
 return v.axis[0].valid==1u && v.axis[1].valid==1u && v.axis[2].valid==1u;
}
fn sdfIntervalVectorSubtract(a:SdfIntervalVector,b:SdfIntervalVector) -> SdfIntervalVector {
 var v:SdfIntervalVector;
 for(var i=0u;i<3u;i++){v.axis[i]=sdfIntervalSubtract(a.axis[i],b.axis[i]);}
 return v;
}
fn sdfIntervalCross(a:SdfIntervalVector,b:SdfIntervalVector) -> SdfIntervalVector {
 var v:SdfIntervalVector;
 for(var i=0u;i<3u;i++){
  let j=(i+1u)%3u;let k=(i+2u)%3u;
  v.axis[i]=sdfIntervalSubtract(sdfIntervalMultiply(a.axis[j],b.axis[k]),sdfIntervalMultiply(a.axis[k],b.axis[j]));
 }
 return v;
}
fn sdfIntervalDot(a:SdfIntervalVector,b:SdfIntervalVector) -> SdfRealInterval {
 var sum:SdfRealInterval;
 for(var axis=0u;axis<3u;axis++){
  let product=sdfIntervalMultiply(a.axis[axis],b.axis[axis]);
  if(axis==0u){sum=product;}else{sum=sdfIntervalAdd(sum,product);}
 }
 return sum;
}
`,he=`
// Producer certificate: rho = ||I - A_f32 M_forward||_inf < 1,
// k >= rho/(1-rho), b >= ||A_f32 t_forward + t_inverse||_inf/(1-rho).
// Canonical local x obeys |x-v|_inf <= k |v|_inf + b for v=A_f32 w+t_inverse.
// Directions use w=0 and b=0. No shader-constructed floating-point inverse is truth.
fn sdfSurfaceInvalidRay(range:vec2u) -> SdfSurfaceRay {
 return SdfSurfaceRay(vec3u(0u),vec3u(0u),vec3u(0u),vec3u(0u),range,0u);
}
fn sdfSurfaceAffineInputValid(inverse:array<vec4u,4>,certificate:vec2u) -> bool {
 for(var column=0u;column<4u;column++){
  for(var axis=0u;axis<4u;axis++){
   if(!sdfSurfaceBitsUsable(inverse[column][axis])){return false;}
  }
 }
 if(any((vec3u(inverse[0].w,inverse[1].w,inverse[2].w)&vec3u(0x7fffffffu))!=vec3u(0u)) || inverse[3].w!=0x3f800000u){return false;}
 for(var axis=0u;axis<2u;axis++){
  let bits=certificate[axis];
  if(!sdfSurfaceBitsUsable(bits) || ((bits&0x80000000u)!=0u && (bits&0x7fffffffu)!=0u)){return false;}
 }
 return true;
}
fn sdfSurfaceAffineValue(inverse:array<vec4u,4>,input:SdfIntervalVector,position:bool) -> SdfIntervalVector {
 var result:SdfIntervalVector;
 for(var axis=0u;axis<3u;axis++){
  var value=sdfIntervalZero();
  for(var column=0u;column<3u;column++){
   value=sdfIntervalAdd(value,sdfIntervalMultiply(sdfIntervalPoint(inverse[column][axis]),input.axis[column]));
  }
  if(position){value=sdfIntervalAdd(value,sdfIntervalPoint(inverse[3][axis]));}
  result.axis[axis]=value;
 }
 return result;
}
fn sdfSurfaceAffineEnvelope(value:SdfIntervalVector,certificate:vec2u,position:bool) -> SdfIntervalVector {
 if(!sdfIntervalVectorValid(value)){return value;}
 var maximum=0f;
 for(var axis=0u;axis<3u;axis++){maximum=max(maximum,max(abs(value.axis[axis].lo),abs(value.axis[axis].hi)));}
 var radius=sdfIntervalMultiply(sdfIntervalPoint(certificate.x),sdfIntervalPoint(bitcast<u32>(maximum)));
 if(position){radius=sdfIntervalAdd(radius,sdfIntervalPoint(certificate.y));}
 var result:SdfIntervalVector;
 for(var axis=0u;axis<3u;axis++){
  if(radius.valid==0u){result.axis[axis]=sdfIntervalInvalid();}
  else {result.axis[axis]=sdfIntervalAdd(value.axis[axis],SdfRealInterval(-radius.hi,radius.hi,1u));}
 }
 return result;
}
fn sdfSurfaceLocalRay(world:SdfSurfaceRay,inverse:array<vec4u,4>,certificate:vec2u) -> SdfSurfaceRay {
 let empty=sdfSurfaceInvalidRay(world.tRange);
 if(world.valid!=1u || !sdfSurfaceAffineInputValid(inverse,certificate) || sdfIntervalRaw(world.tRange.x,world.tRange.y).valid==0u){return empty;}
 // Keep one copy of certified affine arithmetic in the native program.
 // Translation and its rounding certificate apply only to the origin.
 var result=empty;
 for(var part=0u;part<2u;part++){
  let position=part==0u;
  let input=sdfIntervalVector(select(world.directionLo,world.originLo,position),
   select(world.directionHi,world.originHi,position));
  if(!sdfIntervalVectorValid(input)){return empty;}
  let local=sdfSurfaceAffineEnvelope(sdfSurfaceAffineValue(inverse,input,position),certificate,position);
  if(!sdfIntervalVectorValid(local)){return empty;}
  for(var axis=0u;axis<3u;axis++){
   let lo=bitcast<u32>(local.axis[axis].lo);let hi=bitcast<u32>(local.axis[axis].hi);
   if(position){result.originLo[axis]=lo;result.originHi[axis]=hi;}
   else{result.directionLo[axis]=lo;result.directionHi[axis]=hi;}
  }
 }
 result.valid=1u;return result;
}
`,ge={unavailable:0,canonicalEnclosure:1},_e={none:0,input:1,arithmetic:2,determinant:3,interior:4,clip:5},ve=`
struct CanonicalReceiverInput {
 vertices:array<vec3u,3>, forward:array<vec4u,4>, viewProjection:array<vec4u,4>,
 pixel:vec2u, extent:vec2u, sampleOffset:vec2u
}
struct CanonicalReceiverResult {
 state:u32, reason:u32, rasterQualified:u32,
 point:SdfIntervalVector, barycentric:array<SdfRealInterval,2>
}
fn canonicalReceiverUnavailable(reason:u32)->CanonicalReceiverResult {
 var out:CanonicalReceiverResult;out.reason=reason;return out;
}
struct CanonicalReceiverHomogeneous { axis:array<SdfRealInterval,4> }
fn canonicalReceiverRawMatrixValid(matrix:array<vec4u,4>,affine:bool)->bool {
 for(var column=0u;column<4u;column++){
  for(var axis=0u;axis<4u;axis++){
   if(!sdfSurfaceBitsUsable(matrix[column][axis])){return false;}
  }
 }
 if(affine){
  for(var column=0u;column<3u;column++){
   if((matrix[column][3]&0x7fffffffu)!=0u){return false;}
  }
  if(matrix[3][3]!=0x3f800000u){return false;}
 }
 return true;
}
fn canonicalReceiverInputValid(input:CanonicalReceiverInput)->bool {
 for(var vertex=0u;vertex<3u;vertex++){
  for(var axis=0u;axis<3u;axis++){
   if(!sdfSurfaceBitsUsable(input.vertices[vertex][axis])){return false;}
  }
 }
 for(var axis=0u;axis<2u;axis++){
  if(input.extent[axis]==0u || input.extent[axis]>16777216u || input.pixel[axis]>=input.extent[axis]){return false;}
  if(!sdfSurfaceBitsUsable(input.sampleOffset[axis])){return false;}
  let sample=sdfIntervalPoint(input.sampleOffset[axis]);
  if(sample.lo<0 || sample.hi>=1){return false;}
 }
 return canonicalReceiverRawMatrixValid(input.forward,true) && canonicalReceiverRawMatrixValid(input.viewProjection,false);
}
// This explicit interval composition encloses the canonical matrix equation.
// It does not assert a hardware vertex/raster arithmetic implementation order.
fn canonicalReceiverTransform(matrix:array<vec4u,4>,point:CanonicalReceiverHomogeneous)->CanonicalReceiverHomogeneous {
 var out:CanonicalReceiverHomogeneous;
 for(var axis=0u;axis<4u;axis++){
  var value=sdfIntervalZero();
  for(var column=0u;column<4u;column++){
   value=sdfIntervalAdd(value,sdfIntervalMultiply(sdfIntervalPoint(matrix[column][axis]),point.axis[column]));
  }
  out.axis[axis]=value;
 }
 return out;
}
fn canonicalReceiverPlane(clip:CanonicalReceiverHomogeneous,coordinate:SdfRealInterval,axis:u32)->SdfRealInterval {
 return sdfIntervalSubtract(clip.axis[axis],sdfIntervalMultiply(coordinate,clip.axis[3]));
}
fn canonicalReceiverReconstruct(input:CanonicalReceiverInput)->CanonicalReceiverResult {
 if(!canonicalReceiverInputValid(input)){return canonicalReceiverUnavailable(1u);}
 let one=sdfIntervalPoint(0x3f800000u);let two=sdfIntervalPoint(0x40000000u);
 var world:array<CanonicalReceiverHomogeneous,3>;var clip:array<CanonicalReceiverHomogeneous,3>;
 for(var i=0u;i<3u;i++){
  var vertex:CanonicalReceiverHomogeneous;
  for(var axis=0u;axis<3u;axis++){vertex.axis[axis]=sdfIntervalPoint(input.vertices[i][axis]);}
  vertex.axis[3]=one;
  world[i]=canonicalReceiverTransform(input.forward,vertex);
  clip[i]=canonicalReceiverTransform(input.viewProjection,world[i]);
 }
 var coordinate:array<SdfRealInterval,2>;
 for(var axis=0u;axis<2u;axis++){
  let pixel=sdfIntervalAdd(sdfIntervalPoint(bitcast<u32>(f32(input.pixel[axis]))),sdfIntervalPoint(input.sampleOffset[axis]));
  let unit=sdfIntervalDivide(pixel,sdfIntervalPoint(bitcast<u32>(f32(input.extent[axis]))));
  let doubled=sdfIntervalMultiply(two,unit);
  if(axis==0u){coordinate[axis]=sdfIntervalSubtract(doubled,one);}
  else{coordinate[axis]=sdfIntervalSubtract(one,doubled);}
 }
 let a0=canonicalReceiverPlane(clip[0],coordinate[0],0u);let a1=canonicalReceiverPlane(clip[0],coordinate[1],1u);
 let b0=canonicalReceiverPlane(clip[1],coordinate[0],0u);let b1=canonicalReceiverPlane(clip[1],coordinate[1],1u);
 let c0=canonicalReceiverPlane(clip[2],coordinate[0],0u);let c1=canonicalReceiverPlane(clip[2],coordinate[1],1u);
 let ex=sdfIntervalSubtract(b0,a0);let ey=sdfIntervalSubtract(b1,a1);
 let fx=sdfIntervalSubtract(c0,a0);let fy=sdfIntervalSubtract(c1,a1);
 let det=sdfIntervalSubtract(sdfIntervalMultiply(ex,fy),sdfIntervalMultiply(fx,ey));
 if(det.valid==0u){return canonicalReceiverUnavailable(2u);}
 if(det.lo<=0 && det.hi>=0){return canonicalReceiverUnavailable(3u);}
 let uNumerator=sdfIntervalSubtract(sdfIntervalMultiply(a1,fx),sdfIntervalMultiply(a0,fy));
 let vNumerator=sdfIntervalSubtract(sdfIntervalMultiply(a0,ey),sdfIntervalMultiply(a1,ex));
 let u=sdfIntervalDivide(uNumerator,det);let v=sdfIntervalDivide(vNumerator,det);let sum=sdfIntervalAdd(u,v);
 if(u.valid==0u || v.valid==0u || sum.valid==0u){return canonicalReceiverUnavailable(2u);}
 // Only strict interior is admitted. Shared edges remain unavailable rather
 // than borrowing a raster tie or silently broadening a self-contact scope.
 if(u.lo<=0 || v.lo<=0 || sum.hi>=1){return canonicalReceiverUnavailable(4u);}
 let weights=array<SdfRealInterval,3>(sdfIntervalSubtract(one,sum),u,v);
 var point:CanonicalReceiverHomogeneous;var projected:CanonicalReceiverHomogeneous;
 for(var axis=0u;axis<4u;axis++){
  var position=sdfIntervalZero();var value=sdfIntervalZero();
  var anchored=world[0].axis[axis];
  for(var i=0u;i<3u;i++){
   position=sdfIntervalAdd(position,sdfIntervalMultiply(world[i].axis[axis],weights[i]));
   value=sdfIntervalAdd(value,sdfIntervalMultiply(clip[i].axis[axis],weights[i]));
   if(i>0u){anchored=sdfIntervalAdd(anchored,sdfIntervalMultiply(sdfIntervalSubtract(world[i].axis[axis],world[0].axis[axis]),weights[i]));}
  }
  // Preserve the original availability domain when edge subtraction overflows
  // or loses precision. Select a whole checked enclosure, never clamp it.
  if(position.valid!=0u && anchored.valid!=0u && anchored.lo>=position.lo && anchored.hi<=position.hi){position=anchored;}
  point.axis[axis]=position;projected.axis[axis]=value;
 }
 if(projected.axis[3].valid==0u || projected.axis[3].lo<=0){return canonicalReceiverUnavailable(5u);}
 let depth=sdfIntervalDivide(projected.axis[2],projected.axis[3]);
 if(depth.valid==0u || depth.lo<0 || depth.hi>1){return canonicalReceiverUnavailable(5u);}
 var out:CanonicalReceiverResult;
 for(var axis=0u;axis<3u;axis++){
  if(point.axis[axis].valid==0u){return canonicalReceiverUnavailable(2u);}
  out.point.axis[axis]=point.axis[axis];
 }
 out.barycentric[0]=u;out.barycentric[1]=v;
 out.state=1u;out.reason=0u;out.rasterQualified=0u;
 return out;
}
`,ye=fe+me+ve,be=16,xe=new Uint32Array([986788021,978137420,958149586,942159343,916862963,892942545,873478521,844249592,821049939,801716884,775240383,755317466,740244200,719338221,701577962,687815393,954480184,953038410,945698457,925644622,899954745,878852316,851720558,825506270,805517867,775567961,752958061,733624942,708000351,688536137,673593901,652753418,920074388,919156887,913651875,900479164,882653422,858929470,830880151,808991202,779434515,754268713,732707373,704592417,683424260,663763420,639252909,620378488,883440044,883112364,880818606,874723758,856570289,833173954,811809248,783628796,756890124,735001108,704592391,681785833,658258366,632502665,612907338,591739143,841169527,840907382,839137907,833829482,823409240,809187909,783694388,758200870,737098270,705509899,681654764,656095680,629160327,608778564,582826234,559233196,801782535,801782534,800602880,796670708,787102427,771766964,753678981,734345822,704657974,681130509,654784988,627194272,606353754,577255691,553466039,533805151,750336873,750467944,750467938,749615958,746076987,738867981,719534799,697842322,677853780,651180567,624703955,604125577,572930357,549271772,525613181,498284573,694893481,695155624,695942051,696728472,695614335,690436942,680868622,666319554,641415795,619133475,597375440,567884150,545143063,518469810,491993163,471742407,634076114,634600401,636500941,639581122,642071469,640498557,633617214,621755116,607795859,583940658,559626704,539638121,510540030,485570703,463157279,433928034,564870121,565656553,568671205,574700509,581385161,585907104,583875426,575093519,561330862,545798724,524892628,499005792,477575401,451426416,424884209,404436744,485112822,486226934,490224627,498940908,511458266,522533815,528038781,525089580,514210502,498809429,482163162,463288666,436222168,413939797,389822379,362297015,389430268,391724028,401030137,412498932,429341668,447232966,461650833,466762563,462043870,449657445,433273314,416102743,397621450,370358334,348075885,324941423,270220287,272186367,281558012,304495609,338181098,360987599,382024607,395983700,399391472,393296502,379861482,363280726,346503359,326711337,300562229,279000621,102448128,107625472,136068094,172768250,219560941,263404501,290274217,310131555,321862401,323238533,315767284,302856535,287455413,272381975,248723203,225261040,8010752,8993792,18693118,41696251,83508208,142687194,181222321,211237743,226179856,233912979,233781758,227162457,216610991,204552200,183514837,161691065,15360,80896,1391615,5848059,16595954,31407069,52181943,75250553,97794845,114637472,123353608,123615581,116865194,105396212,91633324,77542790]);function Se(){let e=new Uint8Array(xe.byteLength),t=new DataView(e.buffer);for(let[e,n]of xe.entries())t.setUint32(e*4,n,!0);return e}var Ce=new WeakMap;function v(e,t,n){Ce.set(e,n===void 0?{read:t}:{read:t,prepared:n})}function we(e){return Ce.get(e)?.prepared?.()??!0}function Te(e){return Ce.get(e)?.read()}var Ee=/^[a-f0-9]{64}$/,De=`6.0.0`,Oe=Uint8Array.from(`forgeax.shader.source.v4\0`,e=>e.charCodeAt(0));function ke(e){if(e.length>4294967295||e.some(e=>e.length!==32))throw Error(`Invalid shader fragment digest sequence`);let t=new Uint8Array(Oe.length+4+32*e.length);return t.set(Oe),new DataView(t.buffer).setUint32(Oe.length,e.length),e.forEach((e,n)=>{t.set(e,Oe.length+4+n*32)}),t}async function Ae(e){let t=globalThis.crypto?.subtle;return t===void 0?h(e):new Uint8Array(await t.digest(`SHA-256`,e))}var je=new WeakMap,y=new WeakMap,Me=new WeakSet;function Ne(e){return Me.has(e)}function Pe(e){return Array.from(e.indices,t=>e.pool[t])}function Fe(e){let t=je.get(e);return t===void 0&&(t=new p(Pe(e),e.digest),je.set(e,t)),t}function Ie(){return Fe(this).read()}function Le(e){let t=Te(e);if(t!==void 0)return t;let n=y.get(e);return n===void 0?new p([e.wgsl]):Fe(n)}function Re(e){let t=Te(e);if(t!==void 0)return t;let n=y.get(e);return n===void 0?new p([e.composedWgsl]):Fe(n)}function ze(e,t){let n=y.get(e);if(n===void 0)return e.composedWgsl===t;let r=0;for(let e of n.indices){let i=n.pool[e];if(!t.startsWith(i,r))return!1;r+=i.length}return r===t.length}function Be(e,t){let n=y.get(e);return t.test(n===void 0?e.composedWgsl:Pe(n).join(``))}function b(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function x(e){if(typeof e==`object`&&e&&!Object.isFrozen(e)){Object.freeze(e);for(let t of Object.values(e))x(t)}}function Ve(e,t,n,r,i){if(!Object.hasOwn(e,t))return;let a=e[t];if(!Number.isSafeInteger(a)||a<0||a>=n)throw Error(i);r.add(a)}function He(e,t,n){if(!b(e)||typeof e.sourceDigest!=`string`||!Ee.test(e.sourceDigest)||[`wgsl`,`composedWgsl`,`composedWgslUrl`,`composedWgslSha256`,`receipt`,`entryPoints`,`reflection`].some(t=>Object.hasOwn(e,t)))throw Error(`Shader row requires one source digest`);return n.sources.add(e.sourceDigest),Ve(e,`receiptIndex`,t.receipts.length,n.receipts,`Invalid shader receipt reference`),Ve(e,`entryPointsIndex`,t.entryPoints.length,n.entryPoints,`Invalid shader entry points reference`),Ve(e,`reflectionIndex`,t.reflections.length,n.reflections,`Invalid shader reflection reference`),e}function Ue(e,t,n,r){let i=e=>He(e,n,r);return{entries:e.map(i),materials:t.map(e=>{let t=i(e);if(!Array.isArray(t.variants))throw Error(`Material variants must be an array`);return{row:t,variants:t.variants.map(i)}})}}function We(e,t,n,r,i){if(Object.keys(t).length!==e.sources.size)throw Error(`Shader source table has missing or unused entries`);if(e.receipts.size!==n.length)throw Error(`Shader receipt table has unused entries`);if(e.entryPoints.size!==r.length)throw Error(`Shader entry points table has unused entries`);if(e.reflections.size!==i.length)throw Error(`Shader reflection table has unused entries`)}function Ge(e,t,n){let r=new Map,i=new Set,a=n;for(let n of e){let e=Object.hasOwn(t,n)?t[n]:void 0;if(!Array.isArray(e)||e.length===0||!e.every(e=>Number.isSafeInteger(e)&&e>=0&&e<a.length))throw Error(`Invalid shader source fragments: ${n}`);let o=Uint32Array.from(e);for(let e of o)i.add(e);if(!o.some(e=>a[e].length>0))throw Error(`Shader source is empty: ${n}`);r.set(n,{pool:a,indices:o,digest:n})}if(i.size!==a.length)throw Error(`Shader fragment table has unused entries`);return{owners:r,get fragments(){return new Map([...r].map(([e,t])=>[e,Pe(t)]))},get indices(){return new Map([...r].map(([e,t])=>[e,Array.from(t.indices)]))}}}function Ke(e){let t=new Map;return n=>{if(t.has(n))return t.get(n);let r=e[n];if(x(r),!u(r))throw Error(`Invalid shader manifest publication`);return t.set(n,r),r}}function qe(e,t,n){Object.defineProperty(e,"reflection",{enumerable:!0,get:()=>n(t)}),Me.add(e)}function Je(e,t,n,r,i,a=!1){let o=new Map,s=Ke(i),c=(e,c)=>{let{sourceDigest:l,receiptIndex:u,entryPointsIndex:d,reflectionIndex:f,...p}=e,m=l,h={...p,sourceDigest:m,...u===void 0?{}:{receipt:n[u]},...d===void 0?{}:{entryPoints:r[d]},...f===void 0||a?{}:{reflection:i[f]}};a&&f!==void 0&&qe(h,f,s);let ee=t.owners.get(m),te=o.get(m);return te===void 0&&(te=Ie.bind(ee),o.set(m,te)),y.set(h,ee),Object.defineProperty(h,c,{enumerable:!0,get:te}),h};return{entries:e.entries.map(e=>c(e,`wgsl`)),materialShaders:e.materials.map(({row:e,variants:t})=>Object.assign(c(e,`composedWgsl`),{variants:t.map(e=>c(e,`composedWgsl`))}))}}function Ye(e,t){if(!Array.isArray(e.entries)||!Array.isArray(e.materialShaders)||!Array.isArray(e.fragments)||!e.fragments.every(e=>typeof e==`string`)||!b(e.sources)||!Array.isArray(e.receipts)||!e.receipts.every(b)||!Array.isArray(e.entryPoints)||!e.entryPoints.every(oe)||e.reflections!==void 0&&(!Array.isArray(e.reflections)||e.schemaVersion===`5.0.0`&&t.deferReflections!==!0&&!e.reflections.every(u)))throw Error(`Invalid shader manifest publication`)}function Xe(e,t,n,r){if(!Array.isArray(e.reflectionBindings))throw Error(`Invalid shader reflection bindings table`);let i=r?e:structuredClone({reflections:e.reflections??[],reflectionBindings:e.reflectionBindings}),a=rt(i.reflectionBindings),o=new Set,s=(i.reflections??[]).map(e=>{if(!b(e)||!Array.isArray(e.bindingIndices)||Object.hasOwn(e,`boundGlobals`)||Object.hasOwn(e,`entryPoints`))throw Error(`Invalid shader reflection fact references`);let{bindingIndices:r,entryPointsIndex:i,...s}=e,c=r.map(e=>{if(!Number.isSafeInteger(e)||Number(e)<0||Number(e)>=a.length)throw Error(`Invalid shader reflection binding reference`);return o.add(Number(e)),a[Number(e)]});return Ve(e,`entryPointsIndex`,t.length,n,`Invalid shader reflection entry points reference`),{...s,boundGlobals:c,...i===void 0?{}:{entryPoints:t[Number(i)]}}});if(o.size!==a.length)throw Error(`Shader reflection bindings table has unused entries`);return s}function Ze(e,t={}){if(!b(e)||!Object.hasOwn(e,`schemaVersion`))return{manifest:e,sourceFragments:new Map,fragmentTable:[],sourceIndices:new Map};if(e.schemaVersion!==`6.0.0`&&e.schemaVersion!==`5.0.0`)throw Error(`Unsupported shader manifest publication version: ${String(e.schemaVersion)}`);Ye(e,t);let n=Object.freeze([...e.fragments]),r=e.sources,i=structuredClone(e.receipts);x(i);let a=rt(structuredClone(e.entryPoints));x(a);let o=t.deferReflections===!0,s={sources:new Set,receipts:new Set,entryPoints:new Set,reflections:new Set},c=e.schemaVersion===`6.0.0`?Xe(e,a,s.entryPoints,o):rt(o||t.ownedReflections===!0?e.reflections??[]:structuredClone(e.reflections??[]));if(!o&&(x(c),!c.every(u)))throw Error(`Invalid shader manifest publication`);let l={receipts:i,entryPoints:a,reflections:c},d=Ue(e.entries,e.materialShaders,l,s);We(s,r,i,a,c);let f=Ge(s.sources,r,n);return{manifest:Je(d,f,i,a,c,o),get sourceFragments(){return f.fragments},fragmentTable:n,get sourceIndices(){return f.indices}}}async function Qe(e){return et(Ze(e))}async function $e(e){return et(Ze(e,{deferReflections:!0}))}async function et(e){let t=[...e.sourceIndices],n=new TextEncoder,r=[];for(let t=0;t<e.fragmentTable.length;t+=64){let i=await Promise.all(e.fragmentTable.slice(t,t+64).map(e=>Ae(n.encode(e))));r.push(...i)}for(let e=0;e<t.length;e+=16){let n=await Promise.all(t.slice(e,e+16).map(async([e,t])=>[e,await Ae(ke(t.map(e=>r[e])))]));for(let[e,t]of n)if([...t].map(e=>e.toString(16).padStart(2,`0`)).join(``)!==e)throw Error(`Shader source digest mismatch: ${e}`)}return e.manifest}function tt(e){return e===null||typeof e==`string`||typeof e==`boolean`||typeof e==`number`&&Number.isFinite(e)&&!Object.is(e,-0)}function nt(e,t,n,r){if(typeof e!=`object`||!e)return r.safe&&=tt(e),!0;if(t.has(e))return!1;if(n.has(e))return!0;let i=Object.getPrototypeOf(e);if(!Array.isArray(e)&&i!==Object.prototype&&i!==null)return!1;(i===null||Array.isArray(e)&&i!==Array.prototype)&&(r.safe=!1),t.add(e);let a=Object.keys(e);Array.isArray(e)&&(a.length!==e.length||a.some((e,t)=>e!==String(t)))&&(r.safe=!1);for(let i of a){let a=Object.getOwnPropertyDescriptor(e,i);if(a===void 0||!Object.hasOwn(a,`value`)||!nt(a.value,t,n,r))return!1}return t.delete(e),n.add(e),!0}function rt(e){let t={safe:!0};if(!nt(e,new Set,new Set,t))return e;t.safe&&it(e);let n=new Map,r=new Map,i=new Map,a=Symbol(),o=new WeakMap,s=0;function c(e){if(typeof e!=`object`||!e){let t=Object.is(e,-0)?a:e,n=r.get(t);return n===void 0&&(n={value:e,id:s++},r.set(t,n)),n}let t=o.get(e);if(t!==void 0)return t;let l=e,u=Array.isArray(e)?`a${e.length}:`:Object.getPrototypeOf(e)===null?`n:`:`o:`;for(let e of Object.keys(l)){let t=i.get(e);t===void 0&&(t=i.size,i.set(e,t));let n=c(l[e]);l[e]=n.value,u+=`${t}:${n.id};`}let d=n.get(u);return d===void 0&&(d={value:Object.freeze(e),id:s++},n.set(u,d)),o.set(e,d),d}return c(e).value}function it(e){let t=new Map;for(let n of e){if(typeof n!=`object`||!n)continue;let e=n;for(let n of Object.keys(e)){let r=e[n];if(typeof r!=`object`||!r)continue;let i=JSON.stringify(r),a=t.get(i);a===void 0?t.set(i,r):e[n]=a}}}var at=`#define_import_path forgeax_ray::screen_candidate

const RAY_SCREEN_CANDIDATE = 1024u;
const RAY_SCREEN_ENDPOINT_TESTED = 2048u;

                                                                     
                                                                            
fn screenCandidateWord(word:u32)->f32 {
  let sign=(word&0x40000000u)<<1u;
  let exponent=(((word>>23u)&127u)+1u)<<23u;
  return bitcast<f32>(sign|exponent|(word&0x007fffffu));
}
fn screenCandidateWordBits(value:f32)->u32 {
  let raw=bitcast<u32>(value);
  return ((raw&0x80000000u)>>1u)|(((((raw>>23u)&255u)-1u)&127u)<<23u)|(raw&0x007fffffu);
}
fn screenCandidateValid(payload:vec3f)->bool {
  let exponent=(bitcast<vec3u>(payload)>>vec3u(23u))&vec3u(255u);
  return all(exponent>=vec3u(1u))&&all(exponent<=vec3u(128u))&&
    (screenCandidateWordBits(payload.x)&0x40000000u)==0u;
}
fn screenCandidatePack(pixel:vec2u,frame:u32,revision:u32)->vec3f {
  let first=pixel.x|(pixel.y<<14u)|((frame>>31u)<<28u)|((revision>>31u)<<29u);
  return vec3f(screenCandidateWord(first),screenCandidateWord(frame&0x7fffffffu),screenCandidateWord(revision&0x7fffffffu));
}
fn screenCandidateUnpack(payload:vec3f)->vec3u {
  let first=screenCandidateWordBits(payload.x);
  let pixel=(first&16383u)|(((first>>14u)&16383u)<<16u);
  let frame=screenCandidateWordBits(payload.y)|(((first>>28u)&1u)<<31u);
  let revision=screenCandidateWordBits(payload.z)|(((first>>29u)&1u)<<31u);
  return vec3u(pixel,frame,revision);
}
`.replace(/^#define_import_path[^\n]*\r?\n/,``),ot=8,st=`
#define_import_path forgeax_ray::screen_reconstruction
const SP_CURRENT_SUPPORT_MASK:u32=8u;
const SP_CONFIDENCE_BASE:f32=2.0;
const SP_CONFIDENCE_MAX:f32=3.0;
fn spCurrentSupport(flags:u32)->bool{return (flags&SP_CURRENT_SUPPORT_MASK)!=0u;}
// Hardware placement is qualified by the current-frame graph, not a software
// canonical contact certificate. History controls are independent of the selected reconstruction method.
fn spReconstructionSource(expected:vec4u,control:vec4u,frame:u32,revision:u32,source:vec4u,flags:u32)->bool{
 let method=flags&~7u;
 if(method==(SP_CURRENT_SUPPORT_MASK|(SP_CURRENT_SUPPORT_MASK<<1u))){
  return all(source==vec4u(0u))&&all(expected==vec4u(0u))&&all(control==vec4u(0u));
 }
 let receiver=control.x==1u||control.x==2u||control.x==3u;
 return method==SP_CURRENT_SUPPORT_MASK&&source.w!=0u&&all(expected==source)&&receiver&&control.y==frame&&control.z!=0u&&control.w==revision;
}
fn spReconstructionConfidence(value:vec4f)->f32{
 if(!(value.w>SP_CONFIDENCE_BASE&&value.w<=SP_CONFIDENCE_MAX)||
  !all(value.xyz>=vec3f(0.0))||!all(value.xyz<vec3f(1e30))){return 0.0;}
 return value.w-SP_CONFIDENCE_BASE;
}
// Confidence weights an estimator, never ray provenance. Count limits latency.
fn spReconstructionTemporalAlpha(currentConfidence:f32,historyConfidence:f32,count:u32)->f32{
 let frames=f32(max(count,1u));
 return max(1.0/frames,currentConfidence/(currentConfidence+(frames-1.0)*historyConfidence));
}
fn spReconstructionSignal(rgb:vec3f,coverage:f32)->vec4f{
 if(!(coverage>0.0&&coverage<=1.0)){return vec4f(0.0);}
 let value=vec4f(rgb,SP_CONFIDENCE_BASE+coverage);
 if(!(spReconstructionConfidence(value)>0.0)){return vec4f(0.0);}
 return value;
}
`,ct=`
fn sdfInstanceMask(row:u32) -> u32 { return sdfInstanceWord(row,19u); }
fn sdfInstanceFloatUsable(word:u32) -> bool {
 let magnitude=word&0x7fffffffu;
 return magnitude==0u || (magnitude>=0x00800000u && magnitude<=0x7f7fffffu);
}
fn sdfInstanceQuad(row:u32,quad:u32)->vec4u {
 let word=quad*4u;
 return vec4u(sdfInstanceWord(row,word),sdfInstanceWord(row,word+1u),
  sdfInstanceWord(row,word+2u),sdfInstanceWord(row,word+3u));
}
fn sdfInstanceWordsUsable(words:vec4u)->bool {
 let m=words&vec4u(0x7fffffffu);
 return all((m==vec4u(0u))|((m>=vec4u(0x00800000u))&(m<=vec4u(0x7f7fffffu))));
}
fn sdfInstanceValid(row:u32) -> bool {
 if(row>=sdfInstanceRowCount() || sdfInstanceRowCount()>1024u || sdfInstanceMask(row)>255u){return false;}
 let a=sdfInstanceQuad(row,0u);let b=sdfInstanceQuad(row,1u);
 let c=sdfInstanceQuad(row,2u);let d=sdfInstanceQuad(row,3u);
 let last=sdfInstanceQuad(row,8u);
 // The inverse occupies four quads. Quads four and five carry integer metadata.
 if(((a.w|b.w|c.w)&0x7fffffffu)!=0u || d.w!=0x3f800000u){return false;}
 if(last.w!=0u && last.w!=0x3f800000u && last.w!=0x40000000u){return false;}
 return sdfInstanceWordsUsable(a) && sdfInstanceWordsUsable(b) &&
  sdfInstanceWordsUsable(c) && sdfInstanceWordsUsable(d) &&
  sdfInstanceWordsUsable(sdfInstanceQuad(row,6u)) && sdfInstanceWordsUsable(sdfInstanceQuad(row,7u)) &&
  sdfInstanceWordsUsable(last);
}
`,lt=`
struct SdfMeshDfPolicy { receiverBiasVoxels:f32, expansionVoxels:f32, maxErrorVoxels:f32 }
// Identity for biasing a rendering query. It never authorizes an exact leaf skip.
struct SdfMeshDfReceiver { row:u32, primitive:u32, valid:u32 }
struct SdfMeshDfSample { distance:f32, magnitude:f32, gradient:vec3f, valid:u32 }
struct SdfMeshDfPoint { position:vec3f, radius:f32, valid:u32 }
// Per traceWorld invocation: visited candidate tests, actual sample taps,
// exact local work and selected-row preparation. No new resource/binding.
var<private> sdfMeshDfCost:vec4u;
fn sdfMeshDfReserve(remaining:ptr<function,u32>,cost:u32) -> bool {
 if(cost>(*remaining)){return false;}(*remaining)-=cost;return true;
}
fn sdfMeshDfUnknown(t:f32) -> Hit {
 return Hit(vec4u(4u,0x20000000u,0u,0xffffffffu),vec4f(t,0,0,0),vec4f(0),vec4f(0));
}
fn sdfMeshDfFinite(v:f32) -> bool {return (bitcast<u32>(v)&0x7fffffffu)<0x7f800000u;}
fn sdfMeshDfUnit(v:vec3f) -> vec3f {
 let scale=max(abs(v.x),max(abs(v.y),abs(v.z)));
 if(!sdfMeshDfFinite(scale) || scale<bitcast<f32>(0x00800000u)){return vec3f(0);}
 let unit=v/scale;return unit/length(unit);
}
// The inverse's adjugate/determinant gives a conservative local-to-world L1
// operator bound. Interval authority covers reflections and nonuniform scale;
// singular/unsupported transforms remain unavailable rather than using one axis.
fn sdfMeshDfScale(row:u32) -> f32 {
 let inverse=sdfSurfaceInverse(row);
 var rows:array<SdfIntervalVector,3>;
 for(var axis=0u;axis<3u;axis++){
  let r=vec3u(inverse[0][axis],inverse[1][axis],inverse[2][axis]);
  rows[axis]=sdfIntervalVector(r,r);
 }
 var cofactors:array<SdfIntervalVector,3>;
 cofactors[0]=sdfIntervalCross(rows[1],rows[2]);
 cofactors[1]=sdfIntervalCross(rows[2],rows[0]);
 cofactors[2]=sdfIntervalCross(rows[0],rows[1]);
 let det=sdfIntervalDot(rows[0],cofactors[0]);var scale=sdfIntervalZero();
 for(var column=0u;column<3u;column++){for(var axis=0u;axis<3u;axis++){
  let value=sdfIntervalDivide(cofactors[column].axis[axis],det);
  if(value.valid==0u){return 0;}
  let magnitude=sdfSurfaceIntervalMagnitude(value);
  scale=sdfIntervalAdd(scale,sdfIntervalMultiply(magnitude,magnitude));
 }}
 if(scale.valid==0u){return 0;}let root=sqrt(scale.hi);
 if(!sdfMeshDfFinite(root) || root<=0){return 0;}
 return bitcast<f32>(bitcast<u32>(root)+1u);
}
fn sdfMeshDfPoint(ray:SdfSurfaceRay,t:f32) -> SdfMeshDfPoint {
 var query=ray;query.tRange=vec2u(bitcast<u32>(t));
 let box=sdfSurfaceSegmentEnclosure(query);var out=SdfMeshDfPoint(vec3f(0),0,0u);
 var radius=sdfIntervalZero();
 for(var axis=0u;axis<3u;axis++){
  let span=box.axis[axis];if(span.valid==0u){return out;}
  out.position[axis]=span.lo;
  radius=sdfIntervalAdd(radius,sdfIntervalSubtract(span,sdfIntervalPoint(bitcast<u32>(span.lo))));
 }
 if(radius.valid==0u){return out;}out.radius=radius.hi;out.valid=1u;return out;
}
// Same trilinear cell convention as sdfValue, with checked pooled reads and an
// analytic gradient from those SAME eight samples (no six unaccounted queries).
fn sdfMeshDfSample(row:u32,packet:SdfSurfacePacket,p:vec3f) -> SdfMeshDfSample {
 var out=SdfMeshDfSample(0,0,vec3f(0),0u);let m=sdfInstanceAt(row);
 let dimensions=m.field.yzw;
 if(any(dimensions<vec3u(2u))){return out;}
 let q=(p-m.origin.xyz)/m.origin.w;
 if(any(q<vec3f(0)) || any(q>vec3f(dimensions-vec3u(1u)))){return out;}
 for(var axis=0u;axis<3u;axis++){if(!sdfMeshDfFinite(q[axis])){return out;}}
 let cell=vec3u(min(floor(q),vec3f(dimensions-vec3u(2u))));let fraction=q-vec3f(cell);
 for(var tap=0u;tap<8u;tap++){
  let offset=vec3u(tap&1u,(tap>>1u)&1u,tap>>2u);
  let code=sdfSurfaceSampleCode(packet,dimensions,cell+offset);
  if(code.x!=1u){return out;}
  let value=(f32(code.y)-select(0.0,65536.0,code.y>32767u))*m.extent.w/32767.0;
  let weights=select(vec3f(1)-fraction,fraction,offset>vec3u(0u));
  let weight=weights.x*weights.y*weights.z;
  out.distance+=value*weight;out.magnitude+=abs(value)*weight;
  let sign=select(vec3f(-1),vec3f(1),offset>vec3u(0u));
  out.gradient+=value*sign*vec3f(weights.y*weights.z,weights.x*weights.z,weights.x*weights.y)/m.origin.w;
 }
 if(!sdfMeshDfFinite(out.distance) || !sdfMeshDfFinite(out.magnitude)){return out;}
 out.valid=1u;return out;
}
fn sdfMeshDfError(row:u32,packet:SdfSurfacePacket,radius:f32) -> f32 {
 let spacing=sdfIntervalPoint(sdfInstanceWord(row,27u));
 let band=sdfIntervalPoint(sdfInstanceWord(row,31u));
 let unit=sdfIntervalDivide(band,sdfIntervalPoint(bitcast<u32>(32767.0)));
 // Outward binary32 sqrt(3), for the full trilinear cell's diagonal.
 let cell=sdfIntervalMultiply(spacing,sdfIntervalPoint(0x3fddb3d8u));
 let error=sdfIntervalAdd(sdfIntervalAdd(cell,unit),sdfIntervalPoint(packet.coefficients.x));
 let total=sdfIntervalAdd(error,sdfIntervalPoint(bitcast<u32>(radius)));
 if(total.valid==0u){return -1;}return total.hi;
}
fn sdfMeshDfRefine(row:u32,world:SdfSurfaceRay,first:f32,last:f32,
 remaining:ptr<function,u32>,contact:SdfSurfaceContact) -> SdfSurfaceTrace {
 var query=world;query.tRange=bitcast<vec2u>(vec2f(first,last));
 // Receiver-only exact entry has NO prepared-root nonce. This is a new paid
 // local window, not a replay of an original-query prepaid root certificate.
 let before=*remaining;
 let result=sdfSurfaceTraceRow(row,query,remaining,contact);
 sdfMeshDfCost.z+=before-*remaining;return result;
}
fn sdfMeshDfFromExact(ray:Ray,hit:SdfSurfaceTrace,world:SdfSurfaceRay,error:f32) -> Hit {
 let surface=sdfSceneSurfaceHit(ray,hit,world);
 if(surface.state.x!=1u){return sdfMeshDfUnknown(hit.lower);}
 // Local refinement qualifies placement coverage, not an original-ray exact
// tag after bias. Keep approximate metadata even when its primitive is known.
 return Hit(vec4u(1u,0x60000000u,0u,surface.state.y),
  vec4f(hit.lower,max(error,surface.metrics.y),0,1),surface.position,surface.normal);
}
fn sdfMeshDfRow(row:u32,ray:Ray,world:SdfSurfaceRay,remaining:ptr<function,u32>,
 contact:SdfSurfaceContact,offset:vec3f,bias:f32,receiverVoxel:f32,policy:SdfMeshDfPolicy) -> Hit {
 var out=sdfMeshDfUnknown(ray.tMin);
 let packet=sdfSurfacePacket(row);let m=sdfInstanceAt(row);
 if(packet.valid!=1u || packet.prefixEligible!=1u || !sdfSurfaceRowAssociated(row) || m.error.w!=2.0 || any(m.field.yzw<vec3u(2u))){return out;}
 let scale=sdfMeshDfScale(row);let speed=length(ray.direction);
 if(!(scale>0) || !(speed>0) || !sdfMeshDfFinite(scale) || !sdfMeshDfFinite(speed)){return out;}
 // The skipped receiver band is declared approximation, NOT certified empty.
 // Only uncertain near-hit coverage below requests paid local refinement.
 let shift=dot(offset,ray.direction)/dot(ray.direction,ray.direction);
 let last=ray.tMax-shift;
 if(!sdfMeshDfFinite(last) || last<ray.tMin){return out;}
 var shifted=world;
 for(var axis=0u;axis<3u;axis++){
  let value=sdfIntervalAdd(sdfIntervalRaw(world.originLo[axis],world.originHi[axis]),sdfIntervalPoint(bitcast<u32>(offset[axis])));
  if(value.valid==0u){return out;}
  shifted.originLo[axis]=bitcast<u32>(value.lo);shifted.originHi[axis]=bitcast<u32>(value.hi);
 }
 shifted.tRange=bitcast<vec2u>(vec2f(ray.tMin,last));
 let local=sdfSurfaceLocalRay(shifted,sdfSurfaceInverse(row),packet.coefficients.yz);
 if(local.valid!=1u){return out;}
 let lo=m.origin.xyz;let hi=lo+vec3f(m.field.yzw-vec3u(1u))*m.origin.w;
 // Complete authored geometry must fit the sampled volume. A truncated field
 // cannot certify a miss outside its lattice or extrapolate a boundary sample.
 let root=packet.nodes.x;
 let meshLo=bitcast<vec3f>(vec3u(sdfFieldWord(root),sdfFieldWord(root+1u),sdfFieldWord(root+2u)));
 let meshHi=bitcast<vec3f>(vec3u(sdfFieldWord(root+4u),sdfFieldWord(root+5u),sdfFieldWord(root+6u)));
 if(any(meshLo<lo) || any(meshHi>hi)){return out;}
 let bounds=sdfSurfaceSlab(local,bitcast<vec3u>(lo),bitcast<vec3u>(hi));
 if(bounds.certified!=1u){return out;}
 var t=max(ray.tMin,bounds.near);let far=min(last,bounds.far);
 let displacement=length(offset);
 if(!sdfMeshDfFinite(displacement)){return out;}
 out=Hit(vec4u(0u,0x20000000u,0u,0xffffffffu),vec4f(ray.tMax,displacement,0,0),vec4f(0),vec4f(0));
 if(bounds.possible==0u || t>far){return out;}
 let localSpeed=length(bitcast<vec3f>(local.directionLo));
 if(!(localSpeed>0) || !sdfMeshDfFinite(localSpeed)){return sdfMeshDfUnknown(ray.tMin);}
 var first=true;
 loop {
  if(!sdfMeshDfReserve(remaining,8u)){out.state.x=3u;return out;}
  sdfMeshDfCost.y+=8u;
  let point=sdfMeshDfPoint(local,t);
  if(point.valid!=1u){return sdfMeshDfUnknown(t+shift);}
  let sample=sdfMeshDfSample(row,packet,point.position);
  if(sample.valid!=1u){return sdfMeshDfUnknown(t+shift);}
  let error=sdfMeshDfError(row,packet,point.radius);
  let worldError=(2.0*error+policy.expansionVoxels*m.origin.w)*scale+displacement;
  let allowed=max(receiverVoxel,m.origin.w*scale)*policy.maxErrorVoxels;
  if(error<0 || !sdfMeshDfFinite(worldError) || worldError>allowed){return sdfMeshDfUnknown(t+shift);}
  out.metrics.y=max(out.metrics.y,worldError);
  if(first){out.metrics.z=sample.distance;first=false;}
  // The sign vote is approximate, not a proof of being inside an opaque solid.
  if(sample.distance<0 && sample.magnitude>error){return sdfMeshDfUnknown(t+shift);}
  let expansion=policy.expansionVoxels*m.origin.w*clamp((t-ray.tMin)*localSpeed/(2.0*m.origin.w),0.0,1.0);
  if(sample.magnitude<=error+expansion){
   let width=(error+expansion)/localSpeed;
   if(packet.coverage.x!=0u){
    // Partial/MASK is decided only at a nearby canonical primitive. The
    // biased query gets NO original contact exemption and NO Screen hit seed.
    let near=sdfMeshDfRefine(row,shifted,max(ray.tMin,t-width),min(far,t+width),remaining,SdfSurfaceContact(0xffffffffu,0xffffffffu,0u));
    if(near.state==3u){out.state.x=3u;return out;}
    if(near.state==2u){return sdfMeshDfUnknown(t+shift);}
    if(near.state==1u){
     let observed=Ray(bitcast<vec3f>(shifted.originLo),ray.tMin,ray.direction,last,ray.mask);
     var hit=sdfMeshDfFromExact(observed,near,shifted,worldError);hit.metrics.x+=shift;return hit;
    }
    let next=min(far,t+width);
    if(!(next>t)){return sdfMeshDfUnknown(t+shift);}
    if(next==far){return out;}
    t=next;
   }else{
    let inverse=sdfInstanceAt(row).inverse;
    let gradient=sdfMeshDfUnit(transpose(mat3x3f(inverse[0].xyz,inverse[1].xyz,inverse[2].xyz))*sample.gradient);
    if(all(gradient==vec3f(0))){return sdfMeshDfUnknown(t+shift);}
    return Hit(vec4u(1u,0x60000000u,0u,m.ids.x),vec4f(t+shift,worldError,out.metrics.z,1),
     vec4f(bitcast<vec3f>(shifted.originLo)+ray.direction*t,1),vec4f(gradient,0));
   }
  }else{
   let next=t+(sample.magnitude-error)/localSpeed;
   if(!(next>t) || !sdfMeshDfFinite(next)){return sdfMeshDfUnknown(t+shift);}
   t=next;
  }
  if(t>far){return out;}
 }
 return out;
}
fn sdfMeshDfWorld(ray:Ray,world:SdfSurfaceRay,remaining:ptr<function,u32>,receiver:SdfMeshDfReceiver,policy:SdfMeshDfPolicy) -> Hit {
 var out=Hit(vec4u(0u,0x20000000u,0u,0xffffffffu),vec4f(ray.tMax,0,0,0),vec4f(0),vec4f(0));
 if(any(grid.source!=worldSceneExpected())){return sdfMeshDfUnknown(ray.tMin);}
 var normal=vec3f(0);var voxel=grid.originSpacing.w;
 if(receiver.valid==1u){
  if(!sdfMeshDfReserve(remaining,1u)){out.state.x=3u;return out;}
  sdfMeshDfCost.w++;
  let packet=sdfSurfacePacket(receiver.row);
  if(packet.valid!=1u || receiver.primitive>=packet.triangles.y || !sdfSurfaceRowAssociated(receiver.row) ||
   !sdfSurfacePrimitiveOpaque(packet,receiver.primitive)){return sdfMeshDfUnknown(ray.tMin);}
  let surface=SdfSurfaceTrace(1u,receiver.row,receiver.primitive,1u,0,0,0,0u,0u,0u);
  let geometric=sdfSceneSurfaceNormal(surface);
  if(geometric.w!=1.0){return sdfMeshDfUnknown(ray.tMin);}
  normal=geometric.xyz;
  voxel=sdfInstanceAt(receiver.row).origin.w*sdfMeshDfScale(receiver.row);
 }
 let bias=voxel*policy.receiverBiasVoxels;
 let direction=sdfMeshDfUnit(ray.direction);
 if(!sdfMeshDfFinite(bias) || !(bias>=0) || all(direction==vec3f(0))){return sdfMeshDfUnknown(ray.tMin);}
 let offset=(normal+direction)*bias;
 // Include BOTH the original and displaced ray in object candidate culling.
 // This enclosure is candidate coverage, not an exact hit/empty certificate.
 var candidateRay=world;
 for(var axis=0u;axis<3u;axis++){
  let source=sdfIntervalRaw(world.originLo[axis],world.originHi[axis]);
  let moved=sdfIntervalAdd(source,sdfIntervalPoint(bitcast<u32>(offset[axis])));
  if(moved.valid==0u){return sdfMeshDfUnknown(ray.tMin);}
  candidateRay.originLo[axis]=bitcast<u32>(min(source.lo,moved.lo));
  candidateRay.originHi[axis]=bitcast<u32>(max(source.hi,moved.hi));
 }
 let capacity=sdfInstanceRowCount();
 let directory=sdfSurfaceExpectedDirectory(grid.dimensionsCount.w,worldSceneExpected());
 if(directory.valid!=1u || capacity==0u){return sdfMeshDfUnknown(ray.tMin);}
 // The same directory/row checks run before culling. Charge each actual test
 // before executing it, not every directory node skipped by an enclosing slab.
 // No reserved work is refunded, and capacity alone is never live work.
 var candidateWork=0u;
 var candidates=sdfSurfaceSceneCandidates(candidateRay,grid.dimensionsCount.w,ray.mask.x,grid.source,worldSceneExpected(),remaining,&candidateWork);
 sdfMeshDfCost.x+=candidateWork;
 if(candidates.state==3u){out.state.x=3u;return out;}
 if(candidates.state==2u){return sdfMeshDfUnknown(ray.tMin);}
 for(var row=0u;row<grid.dimensionsCount.w;row++){
  if(!sdfSurfaceCandidateContains(&candidates,row)){continue;}
  if(!sdfMeshDfReserve(remaining,1u)){out.state.x=3u;return out;}
  sdfMeshDfCost.w++;
  let hit=sdfMeshDfRow(row,ray,world,remaining,SdfSurfaceContact(0xffffffffu,0xffffffffu,0u),offset,bias,voxel,policy);
  if(hit.state.x==3u || hit.state.x==4u){return hit;}
  if(hit.state.x==1u && (out.state.x==0u || hit.metrics.x<out.metrics.x)){out=hit;}
  else{out.metrics.y=max(out.metrics.y,hit.metrics.y);}
 }
 return out;
}
`,S={magic:1397966416,version:4,indexedVersion:2147483652,candidateMagic:1396916822,candidateFooterWords:8,sceneWords:4,rowWords:20,coverageRecordWords:4,coveragePayloadWords:4,coverageMagic:1396920150,instanceWords:36,maxRows:1024,maxBytes:16777216,maxVertices:1048576,maxPrimitives:1048576,maxNodes:2097151,candidateRowWords:8,candidateNodeWords:8},ut=`fn sdfSurfaceInverse(row:u32) -> array<vec4u,4> {
 var inverse:array<vec4u,4>;
 for(var column=0u;column<4u;column++){
  let first=column*4u;
  inverse[column]=vec4u(sdfInstanceWord(row,first),sdfInstanceWord(row,first+1u),sdfInstanceWord(row,first+2u),sdfInstanceWord(row,first+3u));
 }
 return inverse;
}`,dt=`
struct SdfSurfacePacket {
 valid: u32, meshRegion: vec2u, samples: vec2u,
 positions: vec2u, triangles: vec2u, nodes: vec2u,
 order: vec2u, sidedness: vec2u, coefficients: vec3u, prefixEligible:u32, coverage:vec2u
}
fn sdfSurfacePacketInvalid() -> SdfSurfacePacket {
 return SdfSurfacePacket(0u,vec2u(0),vec2u(0),vec2u(0),vec2u(0),vec2u(0),vec2u(0),vec2u(0),vec3u(0),0u,vec2u(0));
}
fn sdfSurfacePositiveCoefficient(word:u32) -> bool {
 return word==0u || (word>=0x00800000u && word<0x7f800000u);
}
fn sdfSurfacePoolVector(first:u32) -> vec4u {
 return vec4u(sdfFieldWord(first),sdfFieldWord(first+1u),sdfFieldWord(first+2u),sdfFieldWord(first+3u));
}
// Retained candidates must associate the raw row with its own canonical packet.
// This is separate from metadata decoding and from proving an envelope empty.
fn sdfSurfaceRowAssociated(row:u32) -> bool {
 return sdfInstanceWord(row,35u)==0x40000000u &&
  sdfInstanceWord(row,20u)==${S.sceneWords}u+row*${S.rowWords}u;
}
struct SdfSurfaceDirectory {
 valid:u32, geometryEnd:u32, first:u32, words:u32, nodes:u32, rowLimit:u32, epoch:u32, indexed:u32
}
fn sdfSurfaceDirectoryInvalid() -> SdfSurfaceDirectory {return SdfSurfaceDirectory(0u,0u,0u,0u,0u,0u,0u,0u);}
fn sdfSurfaceDirectory() -> SdfSurfaceDirectory {
 let count=sdfFieldWordCount();let capacity=sdfInstanceRowCount();
 if(count<${S.sceneWords}u || count>${S.maxBytes/4}u ||
  capacity==0u || capacity>${S.maxRows}u){return sdfSurfaceDirectoryInvalid();}
 let scene=sdfSurfacePoolVector(0u);let reserved=${S.sceneWords}u+capacity*${S.rowWords+S.coverageRecordWords}u;
 if(scene.x!=${S.magic}u || scene.z!=capacity || scene.w<reserved || scene.w>count){return sdfSurfaceDirectoryInvalid();}
 if(scene.y==${S.version}u){return SdfSurfaceDirectory(1u,scene.w,0u,0u,0u,0u,0u,0u);}
 if(scene.y!=${S.indexedVersion}u || scene.w<reserved+${S.candidateFooterWords}u){return sdfSurfaceDirectoryInvalid();}
 let footer=scene.w-${S.candidateFooterWords}u;
 let a=sdfSurfacePoolVector(footer);let b=sdfSurfacePoolVector(footer+4u);
 let expected=capacity*${S.candidateRowWords}u+(2u*capacity-1u)*${S.candidateNodeWords}u;
 if(a.x!=${S.candidateMagic}u || b.w!=0u || b.z==0u || b.y>capacity ||
  a.y<reserved || a.y>a.z || (a.z&3u)!=0u || a.z>footer || a.w!=expected || a.w!=footer-a.z){return sdfSurfaceDirectoryInvalid();}
 if(b.y==0u){if(b.x!=0u){return sdfSurfaceDirectoryInvalid();}}
 else{if(b.x>2u*b.y-1u){return sdfSurfaceDirectoryInvalid();}}
 return SdfSurfaceDirectory(1u,a.y,a.z,a.w,b.x,b.y,b.z,1u);
}
// The transport first compares its observed source tuple with the independent
// expected facts. Storage World and texture Field share this directory policy.
fn sdfSurfaceExpectedDirectory(rowLimit:u32,expectedSource:vec4u) -> SdfSurfaceDirectory {
 let capacity=sdfInstanceRowCount();let directory=sdfSurfaceDirectory();
 if(expectedSource.w==0u || expectedSource.x%${S.instanceWords}u!=0u ||
  expectedSource.x/${S.instanceWords}u!=capacity || expectedSource.y!=sdfFieldWordCount() ||
  expectedSource.z!=rowLimit || rowLimit>capacity || directory.valid==0u){return sdfSurfaceDirectoryInvalid();}
 if(directory.indexed!=0u && (directory.epoch!=expectedSource.w || directory.rowLimit!=rowLimit)){
  return sdfSurfaceDirectoryInvalid();
 }
 return directory;
}
// Return the next aligned word, or an invalid sentinel. Validate before subtract/add.
fn sdfSurfacePoolSpan(first:u32,length:u32,expected:u32,end:u32) -> u32 {
 if(first!=expected || first>end || length==0u){return 0xffffffffu;}
 if(length>end-first){return 0xffffffffu;}
 return (first+length+3u)&0xfffffffcu;
}
fn sdfSurfacePoolCounts(positions:vec2u,triangles:vec2u,nodes:vec2u,order:vec2u,sides:vec2u) -> bool {
 return positions.y>=3u && positions.y<=${S.maxVertices}u &&
  triangles.y>=1u && triangles.y<=${S.maxPrimitives}u &&
  nodes.y>=1u && nodes.y<=${S.maxNodes}u &&
  order.y>=1u && order.y<=triangles.y && sides.y==(triangles.y+31u)/32u;
}
// One canonical SNORM sample, not interpolation or a signed-union distance.
// Every directory/payload access is guarded by its own admitted sample span.
fn sdfSurfaceSampleCode(packet:SdfSurfacePacket,dimensions:vec3u,cell:vec3u) -> vec3u {
 if(packet.valid!=1u || any(dimensions==vec3u(0)) || any(dimensions>vec3u(16777216u)) ||
  any(cell>=dimensions)){return vec3u(0);}
 let bricks=(dimensions+vec3u(3u))/4u;
 if(bricks.x>packet.samples.y/bricks.y){return vec3u(0);}
 let plane=bricks.x*bricks.y;
 if(plane>packet.samples.y/bricks.z){return vec3u(0);}
 let table=plane*bricks.z;
 if(table>packet.samples.y || packet.samples.y-table<32u){return vec3u(0);}
 let index=((cell.z/4u)*bricks.y+cell.y/4u)*bricks.x+cell.x/4u;
 let offset=sdfFieldWord(packet.samples.x+index);
 if(offset<table || offset>packet.samples.y-32u){return vec3u(0);}
 let lane=((cell.z&3u)*4u+(cell.y&3u))*4u+(cell.x&3u);
 let code=(sdfFieldWord(packet.samples.x+offset+(lane>>1u))>>((lane&1u)*16u))&65535u;
 // -32768 is never emitted by the canonical encoder.
 return vec3u(select(1u,0u,code==32768u),code,1u);
}
// valid=0 is unavailable, never an empty Mesh or a ray miss. All other fields are zero.
// Coverage records belong to rows. Only partial immutable content is shared.
fn sdfSurfaceCoverage(row:u32,primitives:u32,meshFirst:u32) -> vec3u {
 let capacity=sdfInstanceRowCount();
 let first=${S.sceneWords}u+capacity*${S.rowWords}u+row*${S.coverageRecordWords}u;
 let record=sdfSurfacePoolVector(first);
 if(record.x!=row || record.y!=primitives || record.z>2u){return vec3u(0);}
 if(record.z<2u){if(record.w!=0u){return vec3u(0);}return vec3u(1u,record.z,0u);}
 let start=${S.sceneWords}u+capacity*${S.rowWords+S.coverageRecordWords}u;
 let pointer=record.w;
 if(pointer<start || (pointer&3u)!=0u || pointer>meshFirst){return vec3u(0);}
 if(${S.coveragePayloadWords}u>meshFirst-pointer){return vec3u(0);}
 let payload=sdfSurfacePoolVector(pointer);let count=(primitives+31u)/32u;
 if(payload.x!=${S.coverageMagic}u || payload.y!=primitives || payload.z!=count || payload.w!=0u){return vec3u(0);}
 if(((count+3u)/4u)*4u>meshFirst-pointer-${S.coveragePayloadWords}u){return vec3u(0);}
 let bits=pointer+${S.coveragePayloadWords}u;let tail=primitives&31u;
 if(tail!=0u){if((sdfFieldWord(bits+count-1u)>>tail)!=0u){return vec3u(0);}}
 return vec3u(1u,2u,bits);
}
fn sdfSurfacePrimitiveOpaque(packet:SdfSurfacePacket,primitive:u32) -> bool {
 if(packet.valid==0u || primitive>=packet.triangles.y){return false;}
 if(packet.coverage.x<2u){return packet.coverage.x==0u;}
 return ((sdfFieldWord(packet.coverage.y+(primitive>>5u))>>(primitive&31u))&1u)!=0u;
}
fn sdfSurfacePacket(row:u32) -> SdfSurfacePacket {
 let capacity=sdfInstanceRowCount();let directory=sdfSurfaceDirectory();
 if(directory.valid==0u || row>=capacity){return sdfSurfacePacketInvalid();}
 let reserved=${S.sceneWords}u+capacity*${S.rowWords+S.coverageRecordWords}u;
 let first=${S.sceneWords}u+row*${S.rowWords}u;
 let a=sdfSurfacePoolVector(first);let b=sdfSurfacePoolVector(first+4u);
 let c=sdfSurfacePoolVector(first+8u);let d=sdfSurfacePoolVector(first+12u);let e=sdfSurfacePoolVector(first+16u);
 if(a.z!=1u || a.w!=${S.sceneWords}u+capacity*${S.rowWords}u+row*${S.coverageRecordWords}u || b.w>1u ||
  !sdfSurfacePositiveCoefficient(b.z) || !sdfSurfacePositiveCoefficient(e.z) || !sdfSurfacePositiveCoefficient(e.w)){
  return sdfSurfacePacketInvalid();
 }
 if(a.x<reserved || (a.x&3u)!=0u || a.y>directory.geometryEnd || a.y<=a.x){return sdfSurfacePacketInvalid();}
 if(!sdfSurfacePoolCounts(c.xy,c.zw,d.xy,d.zw,e.xy)){return sdfSurfacePacketInvalid();}
 let coverage=sdfSurfaceCoverage(row,c.w,a.x);if(coverage.x==0u){return sdfSurfacePacketInvalid();}
 var next=sdfSurfacePoolSpan(b.x,b.y,a.x,a.y);
 next=sdfSurfacePoolSpan(c.x,c.y*3u,next,a.y);
 next=sdfSurfacePoolSpan(c.z,c.w*3u,next,a.y);
 next=sdfSurfacePoolSpan(d.x,d.y*8u,next,a.y);
 next=sdfSurfacePoolSpan(d.z,d.w,next,a.y);
 next=sdfSurfacePoolSpan(e.x,e.y,next,a.y);
 if(next!=a.y){return sdfSurfacePacketInvalid();}
 let tail=c.w&31u;
 if(tail!=0u){if((sdfFieldWord(e.x+e.y-1u)>>tail)!=0u){return sdfSurfacePacketInvalid();}}
 return SdfSurfacePacket(1u,a.xy,b.xy,c.xy,c.zw,d.xy,d.zw,e.xy,vec3u(b.z,e.z,e.w),b.w,coverage.yz);
}
`,ft=`struct SdfSurfacePrefix { end:f32, samples:u32, valid:u32 }
fn sdfSurfaceIntervalMagnitude(a:SdfRealInterval) -> SdfRealInterval {
 if(a.valid==0u){return sdfIntervalInvalid();}
 return sdfIntervalPoint(bitcast<u32>(max(abs(a.lo),abs(a.hi))));
}
// Source certificate E bounds the stored f32 magnitude against capped unsigned
// distance. Nearest SNORM encoding adds <one code unit band/32767, including
// binary64 encoder rounding. Interval operations cover GPU arithmetic and the
// canonical fround(origin+fround(index*spacing)) lattice reconstruction.
// D(P)>=max(0,abs(code)*band/32767-band/32767-E-|P-C|_1).
// Dividing by |direction|_1 gives an empty prefix in the ORIGINAL ray parameter.
fn sdfSurfaceRootPrefix(row:u32,packet:SdfSurfacePacket,ray:SdfSurfaceRay) -> SdfSurfacePrefix {
 let none=SdfSurfacePrefix(0,0u,0u);
 if(packet.valid!=1u || packet.prefixEligible!=1u || ray.valid!=1u ||
  sdfInstanceWord(row,35u)!=0x40000000u){return none;}
 let dimensions=vec3u(sdfInstanceWord(row,21u),sdfInstanceWord(row,22u),sdfInstanceWord(row,23u));
 if(any(dimensions==vec3u(0)) || any(dimensions>vec3u(16777216u))){return none;}
 let spacing=sdfIntervalPoint(sdfInstanceWord(row,27u));
 let band=sdfIntervalPoint(sdfInstanceWord(row,31u));
 if(spacing.valid==0u || band.valid==0u || spacing.lo<=0 || band.lo<=0){return none;}
 let origin=sdfIntervalVector(ray.originLo,ray.originHi);
 let direction=sdfIntervalVector(ray.directionLo,ray.directionHi);
 let first=sdfIntervalPoint(ray.tRange.x);
 if(!sdfIntervalVectorValid(origin) || !sdfIntervalVectorValid(direction) || first.valid==0u){return none;}
 var cell:vec3u;var radius=sdfIntervalZero();var speed=sdfIntervalZero();
 for(var axis=0u;axis<3u;axis++){
  let latticeOrigin=sdfIntervalPoint(sdfInstanceWord(row,24u+axis));
  let position=sdfIntervalAdd(origin.axis[axis],sdfIntervalMultiply(direction.axis[axis],first));
  let coordinate=sdfIntervalDivide(sdfIntervalSubtract(position,latticeOrigin),spacing);
  if(coordinate.valid==0u){return none;}
  // Any in-range lattice point is sound; nearest-cell accuracy is not a premise.
  cell[axis]=u32(clamp(floor(coordinate.lo),0.0,f32(dimensions[axis]-1u)));
  let index=sdfIntervalPoint(bitcast<u32>(f32(cell[axis])));
  let corner=sdfIntervalAdd(latticeOrigin,sdfIntervalMultiply(index,spacing));
  radius=sdfIntervalAdd(radius,sdfSurfaceIntervalMagnitude(sdfIntervalSubtract(position,corner)));
  speed=sdfIntervalAdd(speed,sdfSurfaceIntervalMagnitude(direction.axis[axis]));
 }
 if(radius.valid==0u || speed.valid==0u || speed.hi<=0){return none;}
 let sample=sdfSurfaceSampleCode(packet,dimensions,cell);
 if(sample.x==0u){return SdfSurfacePrefix(0,sample.z,0u);}
 let magnitude=min(sample.y,65536u-sample.y);
 let unit=sdfIntervalDivide(band,sdfIntervalPoint(bitcast<u32>(32767.0)));
 let quantized=sdfIntervalMultiply(sdfIntervalPoint(bitcast<u32>(f32(magnitude))),unit);
 let error=sdfIntervalPoint(packet.coefficients.x);
 let distance=sdfIntervalSubtract(sdfIntervalSubtract(sdfIntervalSubtract(quantized,unit),error),radius);
 if(distance.valid==0u || distance.lo<=0){return SdfSurfacePrefix(0,1u,0u);}
 let time=sdfIntervalDivide(sdfIntervalPoint(bitcast<u32>(distance.lo)),sdfIntervalPoint(bitcast<u32>(speed.hi)));
 let end=sdfIntervalAdd(first,time);
 if(end.valid==0u || end.lo<=first.lo){return SdfSurfacePrefix(0,1u,0u);}
 return SdfSurfacePrefix(end.lo,1u,1u);
}
`,pt=fe+me+he+dt+ct+ft,C={clear:0,nearBand:1,unknown:2,budget:3},mt=`fn sdfMeshMarchSourceReady(actual:vec4u,expected:vec4u) -> bool {
 let capacity=sdfInstanceRowCount();let directory=sdfSurfaceDirectory();
 if(any(actual!=expected) || expected.w==0u || expected.x%${S.instanceWords}u!=0u ||
  capacity==0u || capacity>${S.maxRows}u || expected.x/${S.instanceWords}u!=capacity ||
  expected.y!=sdfFieldWordCount() || expected.z>capacity || directory.valid!=1u){return false;}
 return directory.indexed==0u || (directory.epoch==expected.w && directory.rowLimit==expected.z);
}
fn sdfMeshMarchLayout(row:u32,packet:SdfSurfacePacket) -> bool {
 let dimensions=vec3u(sdfInstanceWord(row,21u),sdfInstanceWord(row,22u),sdfInstanceWord(row,23u));
 if(any(dimensions==vec3u(0u)) || any(dimensions>vec3u(16777216u))){return false;}
 let spacing=sdfIntervalPoint(sdfInstanceWord(row,27u));
 let band=sdfIntervalPoint(sdfInstanceWord(row,31u));
 if(spacing.valid==0u || band.valid==0u || spacing.lo<=0 || band.lo<=0){return false;}
 let bricks=(dimensions+vec3u(3u))/4u;
 if(bricks.x>packet.samples.y/bricks.y){return false;}
 let plane=bricks.x*bricks.y;
 if(plane>packet.samples.y/bricks.z){return false;}
 let table=plane*bricks.z;
 return table<=packet.samples.y && packet.samples.y-table>=32u;
}
// Do not turn the legacy clamped sampler into coverage outside its authored
// lattice. Require the entire affine position interval inside a conservatively
// narrowed lattice domain before the first sample access at this parameter.
fn sdfMeshMarchCoverage(row:u32,ray:SdfSurfaceRay) -> bool {
 let spacing=sdfIntervalPoint(sdfInstanceWord(row,27u));
 let time=sdfIntervalPoint(ray.tRange.x);
 let origin=sdfIntervalVector(ray.originLo,ray.originHi);
 let direction=sdfIntervalVector(ray.directionLo,ray.directionHi);
 for(var axis=0u;axis<3u;axis++){
  let first=sdfIntervalPoint(sdfInstanceWord(row,24u+axis));
  let index=sdfIntervalPoint(bitcast<u32>(f32(sdfInstanceWord(row,21u+axis)-1u)));
  let last=sdfIntervalAdd(first,sdfIntervalMultiply(index,spacing));
  let position=sdfIntervalAdd(origin.axis[axis],sdfIntervalMultiply(direction.axis[axis],time));
  if(first.valid==0u || last.valid==0u || position.valid==0u ||
   position.lo<first.hi || position.hi>last.lo){return false;}
 }
 return true;
}
`,ht=`${pt}
${ut}
struct SdfMeshMarchRequest {
 state:u32, row:u32, instance:u32, attempts:u32,
 originalRange:vec2u, sampledAt:f32, firstUnresolved:f32,
 samples:u32, remaining:u32, emptyEndLower:f32, expectedSource:vec4u
}
${mt}fn sdfMeshMarchRow(world:SdfSurfaceRay,row:u32,mask:u32,actual:vec4u,expected:vec4u,
 remaining:ptr<function,u32>) -> SdfMeshMarchRequest {
 var out=SdfMeshMarchRequest(${C.unknown}u,row,0xffffffffu,0u,
  world.tRange,0,0,0u,*remaining,0,expected);
 if(mask==0u){out.state=${C.clear}u;return out;}
 if(mask>255u || *remaining>1024u || !sdfMeshMarchSourceReady(actual,expected)) {return out;}
 if(row>=expected.z){return out;}
 let rowMask=sdfInstanceMask(row);
 if(rowMask>255u){return out;}
 if((rowMask&mask)==0u){out.state=${C.clear}u;return out;}
 if(!sdfInstanceValid(row) || !sdfSurfaceRowAssociated(row)){return out;}
 out.instance=sdfInstanceWord(row,16u);
 let packet=sdfSurfacePacket(row);
 if(packet.valid!=1u){return out;}
 let local=sdfSurfaceLocalRay(world,sdfSurfaceInverse(row),packet.coefficients.yz);
 if(local.valid!=1u){return out;}
 let first=bitcast<f32>(world.tRange.x);let last=bitcast<f32>(world.tRange.y);
 out.firstUnresolved=first;out.emptyEndLower=first;
 if(packet.prefixEligible!=1u){out.state=${C.nearBand}u;return out;}
 if(!sdfMeshMarchLayout(row,packet)){return out;}
 loop {
  var sampleRay=local;sampleRay.tRange.x=bitcast<u32>(out.firstUnresolved);
  if(!sdfMeshMarchCoverage(row,sampleRay)){out.state=${C.nearBand}u;return out;}
  if(*remaining==0u){out.state=${C.budget}u;return out;}
  *remaining-=1u;out.attempts++;out.remaining=*remaining;out.sampledAt=out.firstUnresolved;
  let proof=sdfSurfaceRootPrefix(row,packet,sampleRay);
  out.samples+=proof.samples;
  if(proof.valid!=1u || !(proof.end>out.firstUnresolved)){
   out.state=${C.nearBand}u;return out;
  }
  out.emptyEndLower=proof.end;
  // The available proof describes an empty prefix. Equality does not certify
  // the closed endpoint: visit it under the same remaining budget instead.
  if(proof.end>last){out.state=${C.clear}u;out.firstUnresolved=last;return out;}
  out.firstUnresolved=proof.end;
 }
 return out;
}
`,w={magic:1180193620,version:1,headerWords:16,instanceWords:S.instanceWords},gt=`
struct SdfSceneTextureView { valid:u32, instanceWords:u32, fields:vec2u, rowLimit:u32 }
var<private> sdfSceneHeaderChecked:bool;
var<private> sdfSceneHeaderView:SdfSceneTextureView;
fn sdfSceneTextureInvalid()->SdfSceneTextureView {
 return SdfSceneTextureView(0u,0u,vec2u(0u),0u);
}
fn sdfSceneReadHeader()->SdfSceneTextureView {
 let dims=textureDimensions(sdfSceneTexture);let expected=sdfSceneExpected();
 if(dims.x==0u || dims.y==0u || expected.w==0u){return sdfSceneTextureInvalid();}
 if(dims.x>0x3fffffffu/dims.y){return sdfSceneTextureInvalid();}
 let texels=dims.x*dims.y;
 if(texels<${w.headerWords/4}u){return sdfSceneTextureInvalid();}
 var header:array<vec4u,4>;
 for(var i=0u;i<4u;i++){
  header[i]=textureLoad(sdfSceneTexture,vec2i(i32(i%dims.x),i32(i/dims.x)),0);
 }
 let tag=header[0];let spans=header[1];let shape=header[2];let tail=header[3];
 if(any(tag!=vec4u(${w.magic}u,${w.version}u,expected.w,1u)) ||
  spans.x!=${w.headerWords}u || spans.y!=expected.x || spans.w!=expected.y ||
  shape.x!=expected.z || shape.y!=${w.instanceWords}u || any(shape.zw!=dims) ||
  any(tail.yzw!=vec3u(0u))){return sdfSceneTextureInvalid();}
 if(spans.y%${w.instanceWords}u!=0u || shape.x>spans.y/${w.instanceWords}u){return sdfSceneTextureInvalid();}
 if(spans.y>0xffffffffu-${w.headerWords}u){return sdfSceneTextureInvalid();}
 let fieldsStart=${w.headerWords}u+spans.y;
 if(spans.z!=fieldsStart || spans.w>0xffffffffu-fieldsStart){return sdfSceneTextureInvalid();}
 if(tail.x!=fieldsStart+spans.w || tail.x>texels*4u){return sdfSceneTextureInvalid();}
 return SdfSceneTextureView(1u,spans.y,vec2u(fieldsStart,spans.w),shape.x);
}
fn sdfSceneView()->SdfSceneTextureView {
 if(!sdfSceneHeaderChecked){sdfSceneHeaderView=sdfSceneReadHeader();sdfSceneHeaderChecked=true;}
 return sdfSceneHeaderView;
}
fn sdfSceneWord(index:u32)->u32 {
 if(sdfSceneHeaderView.valid==0u || index>=sdfSceneHeaderView.fields.x+sdfSceneHeaderView.fields.y){return 0u;}
 let dims=textureDimensions(sdfSceneTexture);let texel=index>>2u;
 return textureLoad(sdfSceneTexture,vec2i(i32(texel%dims.x),i32(texel/dims.x)),0)[index&3u];
}
fn sdfFieldWordCount()->u32{return sdfSceneHeaderView.fields.y;}
fn sdfFieldWord(index:u32)->u32 {
 if(sdfSceneHeaderView.valid==0u || index>=sdfSceneHeaderView.fields.y){return 0u;}
 return sdfSceneWord(sdfSceneHeaderView.fields.x+index);
}
fn sdfInstanceRowCount()->u32{return sdfSceneHeaderView.instanceWords/${w.instanceWords}u;}
fn sdfInstanceWord(row:u32,word:u32)->u32 {
 if(sdfSceneHeaderView.valid==0u || row>=sdfSceneHeaderView.instanceWords/${w.instanceWords}u || word>=${w.instanceWords}u){return 0u;}
 return sdfSceneWord(${w.headerWords}u+row*${w.instanceWords}u+word);
}
fn sdfSceneRowLimit()->u32{return sdfSceneHeaderView.rowLimit;}
`,_t={indexed:0,fullRoster:1,unknown:2},vt=yt();function yt(e=!1){let t=e?`if(!sdfSurfaceCharge(remaining)){out.state=3u;return out;}(*work)++;
`:``;return`
struct SdfSurfaceCandidates { rows:array<u32,32>, state:u32, nodeVisits:u32 }
fn sdfSurfaceCandidatesUnknown(visits:u32) -> SdfSurfaceCandidates {
 var out:SdfSurfaceCandidates;out.state=2u;out.nodeVisits=visits;return out;
}
fn sdfSurfaceCandidateContains(candidates:ptr<function,SdfSurfaceCandidates>,row:u32) -> bool {
 return (*candidates).state!=2u && row<${S.maxRows}u && ((*candidates).rows[row>>5u]&(1u<<(row&31u)))!=0u;
}
fn sdfSurfaceCandidateBoxValid(lo:vec3u,hi:vec3u,enclosed:bool) -> bool {
 if(!enclosed){return all(lo==vec3u(0u)) && all(hi==vec3u(0u));}
 for(var axis=0u;axis<3u;axis++){
  if(!sdfInstanceFloatUsable(lo[axis]) || !sdfInstanceFloatUsable(hi[axis])){return false;}
 }
 return all(bitcast<vec3f>(lo)<=bitcast<vec3f>(hi));
}
fn sdfSurfaceCandidateLeafValid(directory:SdfSurfaceDirectory,row:u32,flags:u32,lo:vec3u,hi:vec3u) -> bool {
 if(row>=directory.rowLimit){return false;}
 let at=directory.first+row*${S.candidateRowWords}u;
 let a=sdfSurfacePoolVector(at);let b=sdfSurfacePoolVector(at+4u);
 if(a.w>1u || b.w!=0u || a.w!=select(0u,1u,(flags&0x40000000u)!=0u)){return false;}
 return all(a.xyz==lo) && all(b.xyz==hi);
}
fn sdfSurfaceCandidateChildrenValid(first:u32,node:u32,escape:u32,count:u32) -> bool {
 if(node+1u>=escape){return false;}
 let left=first+(node+1u)*${S.candidateNodeWords}u;
 let right=sdfFieldWord(left+7u);
 if(right<=node+1u || right>=escape || right>=count){return false;}
 return sdfFieldWord(first+right*${S.candidateNodeWords}u+7u)==escape;
}
// Candidate directory work is separately bounded and reported. It never
// consumes or increases the caller's original Mesh/triangle/sample ledger.
fn sdfSurfaceSceneCandidates(world:SdfSurfaceRay,rowLimit:u32,mask:u32,actualSource:vec4u,expectedSource:vec4u${e?`,remaining:ptr<function,u32>,work:ptr<function,u32>`:``}) -> SdfSurfaceCandidates {
 var out:SdfSurfaceCandidates;
 let capacity=sdfInstanceRowCount();let directory=sdfSurfaceExpectedDirectory(rowLimit,expectedSource);
 if(any(actualSource!=expectedSource) || directory.valid==0u || !sdfSurfaceRayUsable(world)){
  return sdfSurfaceCandidatesUnknown(0u);
 }
 var selected=0u;
 for(var row=0u;row<rowLimit;row++){
${t}  if((sdfInstanceMask(row)&mask)==0u){continue;}
  if(!sdfInstanceValid(row)){return sdfSurfaceCandidatesUnknown(0u);}selected++;
 }
 if(directory.indexed==0u){
  out.state=1u;
  for(var row=0u;row<rowLimit;row++){
${t}   if((sdfInstanceMask(row)&mask)!=0u){out.rows[row>>5u]|=1u<<(row&31u);}
  }
  return out;
 }
 if(selected>0u && directory.nodes<2u*selected-1u){return sdfSurfaceCandidatesUnknown(0u);}
 let first=directory.first+capacity*${S.candidateRowWords}u;
 var node=0u;
 loop {
  if(node>=directory.nodes){break;}
  if(out.nodeVisits>=2u*capacity-1u){return sdfSurfaceCandidatesUnknown(out.nodeVisits);}
${t}  out.nodeVisits++;
  let at=first+node*${S.candidateNodeWords}u;
  let a=sdfSurfacePoolVector(at);let b=sdfSurfacePoolVector(at+4u);
  let flags=a.w;let escape=b.w;let leaf=(flags&0x80000000u)!=0u;
  if(escape<=node || escape>directory.nodes || (node==0u && escape!=directory.nodes) ||
    (flags&0x3ffffc00u)!=0u || !sdfSurfaceCandidateBoxValid(a.xyz,b.xyz,(flags&0x40000000u)!=0u)){
   return sdfSurfaceCandidatesUnknown(out.nodeVisits);
  }
  if(leaf){
   let row=flags&1023u;
   if(escape!=node+1u || !sdfSurfaceCandidateLeafValid(directory,row,flags,a.xyz,b.xyz)){
    return sdfSurfaceCandidatesUnknown(out.nodeVisits);
   }
  }else{
   if((flags&1023u)!=0u || !sdfSurfaceCandidateChildrenValid(first,node,escape,directory.nodes)){
    return sdfSurfaceCandidatesUnknown(out.nodeVisits);
   }
  }
  if((flags&0x40000000u)!=0u){
   let slab=sdfSurfaceSlab(world,a.xyz,b.xyz);
   if(slab.certified==1u && slab.possible==0u){node=escape;continue;}
  }
  if(leaf){
   let row=flags&1023u;
   if((sdfInstanceMask(row)&mask)!=0u){out.rows[row>>5u]|=1u<<(row&31u);}
   node=escape;
  }else{node++;}
 }
 return out;
}
`}var bt=`// A caller may prune only when certified=1; possible=1 is not a surface hit.
struct SdfSurfaceBounds { possible: u32, certified: u32, near: f32, far: f32 }

`,xt=`fn sdfSurfaceSlab(ray:SdfSurfaceRay,loBits:vec3u,hiBits:vec3u) -> SdfSurfaceBounds {
 let unknown=SdfSurfaceBounds(1u,0u,0,0);
 let range=sdfIntervalRaw(ray.tRange.x,ray.tRange.y);
 if(ray.valid!=1u || range.valid==0u){return unknown;}
 var near=range.lo;var far=range.hi;
 let origin=sdfIntervalVector(ray.originLo,ray.originHi);
 let direction=sdfIntervalVector(ray.directionLo,ray.directionHi);
 let boxBounds=sdfIntervalVector(loBits,hiBits);
 if(!sdfIntervalVectorValid(origin) || !sdfIntervalVectorValid(direction) || !sdfIntervalVectorValid(boxBounds)){return unknown;}
 for(var i=0u;i<3u;i++){
  let box=boxBounds.axis[i];let o=origin.axis[i];let d=direction.axis[i];
  if(d.lo==0 && d.hi==0){
   if(o.hi<box.lo || o.lo>box.hi){return SdfSurfaceBounds(0u,1u,near,far);}
   continue;
  }
  if(d.lo<=0 && d.hi>=0){return unknown;}
  // On a sign-stable direction interval, the two outer slab times are
  // monotone in the plane and origin. The numerator sign selects the divisor.
  if(max(abs(d.lo),abs(d.hi))>bitcast<f32>(0x7e800000u)){return unknown;}
  for(var side=0u;side<2u;side++){
   let upper=side!=0u;let highPlane=upper==(d.lo>0.0);
   let edge=select(box.lo,box.hi,highPlane);
   let coordinate=select(o.hi,o.lo,highPlane);
   var delta=sdfIntervalZero();
   if(edge!=coordinate){delta=sdfIntervalSumEndpoint(edge,-coordinate);}
   if(delta.valid==0u){return unknown;}
   let numerator=select(delta.lo,delta.hi,highPlane);
   let divisor=select(d.lo,d.hi,upper==(numerator<0.0));
   let time=sdfIntervalQuotientEndpoint(numerator,divisor);
   if(time.valid==0u){return unknown;}
   if(upper){far=min(far,time.hi);}else{near=max(near,time.lo);}
  }
  if(near>far){return SdfSurfaceBounds(0u,1u,near,far);}
 }
 return SdfSurfaceBounds(1u,1u,near,far);
}
`,St=fe+`// state: clear=0, hit=1, uncertain=2. Only hit certifies a primitive intersection.
struct SdfSurfaceIntersection { state: u32, tLower: f32, tUpper: f32, frontFace: u32 }
`+bt+me+`fn sdfSurfaceTriangleTighten(a:SdfRealInterval,b:SdfRealInterval) -> SdfRealInterval {
 if(a.valid==0u || b.valid==0u){return sdfIntervalInvalid();}
 let lo=max(a.lo,b.lo);let hi=min(a.hi,b.hi);
 if(lo>hi){return sdfIntervalInvalid();}
 return SdfRealInterval(lo,hi,1u);
}
// Test exact coordinate symmetries in primitive space. If both edge vertices,
 // the ray origin and its direction satisfy x=y (or x=-y), the ray intersects
 // the triangle on that edge's line. The nonzero determinant excludes coplanarity.
fn sdfSurfaceSignedEqual(x:u32,y:u32,sign:u32)->bool {
 return (x^y)==sign || ((x|y)&0x7fffffffu)==0u;
}
fn sdfSurfaceProjectedEdge(ray:SdfSurfaceRay,a:vec3u,b:vec3u)->bool {
 for(var i=0u;i<3u;i++){
  let j=(i+1u)%3u;
  if(!sdfSurfaceSignedEqual(ray.originLo[i],ray.originHi[i],0u) || !sdfSurfaceSignedEqual(ray.originLo[j],ray.originHi[j],0u) ||
     !sdfSurfaceSignedEqual(ray.directionLo[i],ray.directionHi[i],0u) || !sdfSurfaceSignedEqual(ray.directionLo[j],ray.directionHi[j],0u)){continue;}
  for(var sign=0u;sign<2u;sign++){
   let flip=sign<<31u;
   if(sdfSurfaceSignedEqual(a[i],a[j],flip) && sdfSurfaceSignedEqual(b[i],b[j],flip) &&
      sdfSurfaceSignedEqual(ray.originLo[i],ray.originLo[j],flip) &&
      sdfSurfaceSignedEqual(ray.directionLo[i],ray.directionLo[j],flip)){return true;}
  }
 }
 return false;
}
fn sdfSurfaceTriangle(ray:SdfSurfaceRay,aBits:vec3u,bBits:vec3u,cBits:vec3u) -> SdfSurfaceIntersection {
 let unknown=SdfSurfaceIntersection(2u,0,0,0u);
 let range=sdfIntervalRaw(ray.tRange.x,ray.tRange.y);
 if(ray.valid!=1u || range.valid==0u){return unknown;}
 let o=sdfIntervalVector(ray.originLo,ray.originHi);
 let d=sdfIntervalVector(ray.directionLo,ray.directionHi);
 let a=sdfIntervalVector(aBits,aBits);
 let e1=sdfIntervalVectorSubtract(sdfIntervalVector(bBits,bBits),a);
 let e2=sdfIntervalVectorSubtract(sdfIntervalVector(cBits,cBits),a);
 let p=sdfIntervalCross(d,e2);var det=sdfIntervalDot(e1,p);
 if(det.valid==0u || (det.lo<=0 && det.hi>=0)){return unknown;}
 let s=sdfIntervalVectorSubtract(o,a);let q=sdfIntervalCross(s,e1);
 // Evaluate the three barycentric/time numerators with one interval dot kernel.
 var numerators:array<SdfRealInterval,3>;
 for(var i=0u;i<3u;i++){
  var lhs=s;var rhs=p;
  if(i!=0u){rhs=q;if(i==1u){lhs=d;}else{lhs=e2;}}
  numerators[i]=sdfIntervalDot(lhs,rhs);
 }
 var u=numerators[0];var v=numerators[1];var t=numerators[2];
 let frontFace=select(0u,1u,det.lo>0);
 if(det.hi<0){det=sdfIntervalNegate(det);u=sdfIntervalNegate(u);v=sdfIntervalNegate(v);t=sdfIntervalNegate(t);}
 let sum=sdfIntervalAdd(u,v);
 if(u.valid==0u || v.valid==0u || t.valid==0u || sum.valid==0u){return unknown;}
 if(u.hi<0 || v.hi<0 || sum.lo>det.hi){return SdfSurfaceIntersection(0u,0,0,frontFace);}
 let time=sdfIntervalDivide(t,det);
 if(time.valid==0u){return unknown;}
 if(time.hi<range.lo || time.lo>range.hi){return SdfSurfaceIntersection(0u,0,0,frontFace);}
 let lo=max(time.lo,range.lo);let hi=min(time.hi,range.hi);
 if(u.lo>=0 && v.lo>=0 && sum.hi<=det.lo && time.lo>=range.lo && time.hi<=range.hi){
  return SdfSurfaceIntersection(1u,lo,hi,frontFace);
 }
 // Only refine the unresolved path. The cyclic W numerator retains the shared
 // origin dependence lost by adding independently bounded U and V.
 let b=sdfIntervalVector(bBits,bBits);let c=sdfIntervalVector(cBits,cBits);
 // Each refinement is a scalar triple product in the same operand order as
 // its independent interval certificate. Share the native cross/dot body.
 var affine:array<SdfRealInterval,3>;
 for(var i=0u;i<3u;i++){
  var lhs=s;var first=e1;var second=d;
  if(i==1u){second=e2;}
  if(i==2u){lhs=sdfIntervalVectorSubtract(b,o);first=d;second=sdfIntervalVectorSubtract(c,b);}
  let value=sdfIntervalDot(lhs,sdfIntervalCross(first,second));
  if(frontFace==0u){affine[i]=sdfIntervalNegate(value);}else{affine[i]=value;}
 }
 let affineV=affine[0];let affineT=affine[1];let affineW=affine[2];
 var refinedV=sdfSurfaceTriangleTighten(v,affineV);
 let refinedT=sdfSurfaceTriangleTighten(t,affineT);
 var refinedW=sdfSurfaceTriangleTighten(sdfIntervalSubtract(det,sum),affineW);
 var bounds=array<SdfRealInterval,3>(u,refinedV,refinedW);
 let starts=array<vec3u,3>(aBits,aBits,bBits);let ends=array<vec3u,3>(cBits,bBits,cBits);
 for(var edge=0u;edge<3u;edge++){
  let bound=bounds[edge];
  if(bound.valid==1u && bound.lo<0.0 && bound.hi>=0.0 && sdfSurfaceProjectedEdge(ray,starts[edge],ends[edge])){
   bounds[edge]=sdfIntervalZero();
  }
 }
 u=bounds[0];refinedV=bounds[1];refinedW=bounds[2];
 let refinedTime=sdfIntervalDivide(refinedT,det);
 if(refinedV.valid==1u && refinedW.valid==1u && refinedTime.valid==1u){
  if(refinedV.hi<0 || refinedW.hi<0 || refinedTime.hi<range.lo || refinedTime.lo>range.hi){
   return SdfSurfaceIntersection(0u,0,0,frontFace);
  }
  if(u.lo>=0 && refinedV.lo>=0 && refinedW.lo>=0 &&
     refinedTime.lo>=range.lo && refinedTime.hi<=range.hi){
   return SdfSurfaceIntersection(1u,refinedTime.lo,refinedTime.hi,frontFace);
  }
 }
 return SdfSurfaceIntersection(2u,lo,hi,frontFace);
}
`+xt,Ct=St+he,wt=96,Tt=`fn sdfSurfaceRayUsable(ray:SdfSurfaceRay) -> bool {
 return ray.valid==1u && sdfIntervalRaw(ray.tRange.x,ray.tRange.y).valid==1u &&
  sdfIntervalVectorValid(sdfIntervalVector(ray.originLo,ray.originHi)) &&
  sdfIntervalVectorValid(sdfIntervalVector(ray.directionLo,ray.directionHi));
}
`,Et=`struct SdfSurfaceRootRequest {
 expected:vec4u, control:vec4u, payload:array<vec4u,4>
}
fn sdfSurfaceRootRequestEmpty(world:SdfSurfaceRay,mask:u32,budget:u32,expected:vec4u,context:vec2u) -> SdfSurfaceRootRequest {
 var out:SdfSurfaceRootRequest;out.expected=expected;out.control=vec4u(1u,0xffffffffu,0u,budget);
 out.payload[0]=vec4u(world.originLo,mask);out.payload[1]=vec4u(world.directionLo,budget);
 out.payload[2]=vec4u(world.tRange,0u,0u);out.payload[3]=vec4u(0xffffffffu,0u,context);
 return out;
}
fn sdfSurfaceRootRequestMatches(request:SdfSurfaceRootRequest,world:SdfSurfaceRay,mask:u32,
 expected:vec4u,budget:u32,context:vec2u) -> bool {
 if(any(request.expected!=expected) || expected.w==0u || world.valid!=1u ||
  any(world.originLo!=world.originHi) || any(world.directionLo!=world.directionHi) ||
  any(request.payload[0]!=vec4u(world.originLo,mask)) ||
  any(request.payload[1]!=vec4u(world.directionLo,budget)) ||
  any(request.payload[2].xy!=world.tRange) || any(request.payload[3].zw!=context)){return false;}
 if(request.control.x==1u){return request.control.y==0xffffffffu && request.control.z==0u &&
  request.control.w==budget && all(request.payload[2].zw==vec2u(0)) &&
  request.payload[3].x==0xffffffffu && request.payload[3].y==0u;}
 if(request.control.x!=2u || budget==0u || request.control.y>=expected.z ||
  (request.control.z!=1u && request.control.z!=3u) || request.control.w!=budget-1u ||
  request.payload[2].w>1u || request.payload[3].y>1u){return false;}
 if(request.control.z==1u){return all(request.payload[2].zw==vec2u(0)) && request.payload[3].y==0u;}
 if(request.payload[2].w==0u){return request.payload[2].z==0u;}
 let end=sdfIntervalPoint(request.payload[2].z);let first=sdfIntervalPoint(world.tRange.x);
 return end.valid==1u && first.valid==1u && end.lo>first.lo;
}
fn sdfSurfaceRedeemRoot(row:u32,world:SdfSurfaceRay,request:SdfSurfaceRootRequest,expected:vec4u,mask:u32,
 remaining:ptr<function,u32>,consumed:ptr<function,u32>,context:vec2u) -> u32 {
 if(request.control.x!=2u || request.control.y!=row){return 0u;}
 if(*consumed!=0u || !sdfSurfaceRootRequestMatches(request,world,mask,expected,*remaining,context) ||
  request.payload[3].x!=sdfInstanceWord(row,16u)){return 2u;}
 *remaining=request.control.w;*consumed=1u;return 1u;
}
`,Dt=`fn sdfSurfaceSegmentEnclosure(ray:SdfSurfaceRay) -> SdfIntervalVector {
 var segment:SdfIntervalVector;
 let origin=sdfIntervalVector(ray.originLo,ray.originHi);
 let direction=sdfIntervalVector(ray.directionLo,ray.directionHi);
 let time=sdfIntervalRaw(ray.tRange.x,ray.tRange.y);
 if(!sdfIntervalVectorValid(origin) || !sdfIntervalVectorValid(direction) || time.valid==0u){return segment;}
 for(var axis=0u;axis<3u;axis++){
  segment.axis[axis]=sdfIntervalAdd(origin.axis[axis],sdfIntervalMultiply(direction.axis[axis],time));
 }
 return segment;
}
fn sdfSurfaceSegmentBoundsClear(segment:ptr<function,SdfIntervalVector>,lo:vec3u,hi:vec3u) -> bool {
 let bounds=sdfIntervalVector(lo,hi);
 if(!sdfIntervalVectorValid(bounds)){return false;}
 for(var axis=0u;axis<3u;axis++){
  let position=(*segment).axis[axis];
  if(position.valid!=0u && (position.hi<bounds.axis[axis].lo || position.lo>bounds.axis[axis].hi)){return true;}
 }
 return false;
}
fn sdfSurfaceSegmentBoxClear(ray:SdfSurfaceRay,lo:vec3u,hi:vec3u) -> bool {
 var segment=sdfSurfaceSegmentEnclosure(ray);
 return sdfSurfaceSegmentBoundsClear(&segment,lo,hi);
}
`,Ot=`${bt}${xt}
${Tt}
${ut}
${Dt}${Et}${mt}
// Every SNORM magnitude is <=band. If one axis separates the original position
// from the ENTIRE lattice by >=band, the old clamped root lower cannot be useful,
// even before subtracting its code-unit/E errors. Failure proves nothing.
fn sdfSurfaceRootOldSampleUnusable(row:u32,ray:SdfSurfaceRay) -> bool {
 let spacing=sdfIntervalPoint(sdfInstanceWord(row,27u));let band=sdfIntervalPoint(sdfInstanceWord(row,31u));
 if(spacing.valid==0u || band.valid==0u || spacing.lo<=0 || band.lo<=0){return false;}
 let origin=sdfIntervalVector(ray.originLo,ray.originHi);let direction=sdfIntervalVector(ray.directionLo,ray.directionHi);
 let time=sdfIntervalPoint(ray.tRange.x);
 for(var axis=0u;axis<3u;axis++){
  let first=sdfIntervalPoint(sdfInstanceWord(row,24u+axis));
  let index=sdfIntervalPoint(bitcast<u32>(f32(sdfInstanceWord(row,21u+axis)-1u)));
  let last=sdfIntervalAdd(first,sdfIntervalMultiply(index,spacing));
  let position=sdfIntervalAdd(origin.axis[axis],sdfIntervalMultiply(direction.axis[axis],time));
  if(first.valid==0u || last.valid==0u || position.valid==0u){return false;}
  var separation=sdfIntervalZero();
  if(position.hi<first.lo){separation=sdfIntervalSubtract(first,position);}
  else if(position.lo>last.hi){separation=sdfIntervalSubtract(position,last);}
  if(separation.valid==1u && separation.lo>=band.hi){return true;}
 }
 return false;
}
fn sdfSurfacePrepareRoot(world:SdfSurfaceRay,row:u32,mask:u32,actual:vec4u,expected:vec4u,budget:u32,context:vec2u) -> SdfSurfaceRootRequest {
 var out=sdfSurfaceRootRequestEmpty(world,mask,budget,expected,context);
 if(budget==0u || budget>1024u || mask==0u || mask>255u ||
  any(world.originLo!=world.originHi) || any(world.directionLo!=world.directionHi) ||
  !sdfMeshMarchSourceReady(actual,expected) || row>=expected.z ||
  !sdfInstanceValid(row) || (sdfInstanceMask(row)&mask)==0u || !sdfSurfaceRowAssociated(row)){return out;}
 let packet=sdfSurfacePacket(row);if(packet.valid!=1u || packet.nodes.y==0u){return out;}
 let local=sdfSurfaceLocalRay(world,sdfSurfaceInverse(row),packet.coefficients.yz);
 if(local.valid!=1u){return out;}
 let at=packet.nodes.x;let escape=sdfFieldWord(at+3u);
 if(escape==0u || escape>packet.nodes.y){return out;}
 out.control=vec4u(2u,row,1u,budget-1u);out.payload[3].x=sdfInstanceWord(row,16u);
 let lo=vec3u(sdfFieldWord(at),sdfFieldWord(at+1u),sdfFieldWord(at+2u));
 let hi=vec3u(sdfFieldWord(at+4u),sdfFieldWord(at+5u),sdfFieldWord(at+6u));
 if(sdfSurfaceSegmentBoxClear(local,lo,hi)){return out;}
 let bounds=sdfSurfaceSlab(local,lo,hi);let last=bitcast<f32>(world.tRange.y);
 if(bounds.certified==1u && (bounds.possible==0u || bounds.near>last)){return out;}
 var sampleRay=local;
 // A certified LOWER entry may replace a provably useless old sample. Never
 // shorten the refinement ray, substitute far/upper, or clamp an uncovered point.
 if(packet.prefixEligible==1u && sdfMeshMarchLayout(row,packet) &&
  bounds.certified==1u && bounds.possible==1u && sdfSurfaceRootOldSampleUnusable(row,local)){
  sampleRay.tRange.x=bitcast<u32>(bounds.near);
  if(!sdfMeshMarchCoverage(row,sampleRay)){sampleRay=local;}
 }
 let prefix=sdfSurfaceRootPrefix(row,packet,sampleRay);
 out.control.z=3u;out.payload[2].z=bitcast<u32>(prefix.end);out.payload[2].w=prefix.valid;
 out.payload[3].y=prefix.samples;
 return out;
}
`,kt=pt+Ot,At=`${Ct}
${dt}
struct SdfSurfaceTrace {
 state:u32, row:u32, primitive:u32, frontFace:u32,
 lower:f32, upper:f32, uncertain:f32, reserved:u32, prefixSamples:u32, hasUncertainty:u32
}
fn sdfSurfaceTraceEmpty(last:f32) -> SdfSurfaceTrace {
 return SdfSurfaceTrace(0u,0xffffffffu,0xffffffffu,0u,last,last,last,0u,0u,0u);
}
${Tt}fn sdfSurfaceCharge(remaining:ptr<function,u32>) -> bool {
 if(*remaining==0u){return false;}*remaining-=1u;return true;
}
${ft}fn sdfSurfaceVertex(packet:SdfSurfacePacket,index:u32) -> vec3u {
 let first=packet.positions.x+index*3u;
 return vec3u(sdfFieldWord(first),sdfFieldWord(first+1u),sdfFieldWord(first+2u));
}
${Dt}${ut}
fn sdfSurfaceLeafTrianglePrepared(packet:SdfSurfacePacket,slot:u32,ray:SdfSurfaceRay,segment:ptr<function,SdfIntervalVector>) -> SdfSurfaceTrace {
 var out=sdfSurfaceTraceEmpty(bitcast<f32>(ray.tRange.y));
 if(slot>=packet.order.y){out.state=2u;out.lower=bitcast<f32>(ray.tRange.x);return out;}
 let primitive=sdfFieldWord(packet.order.x+slot);
 if(primitive>=packet.triangles.y){out.state=2u;out.lower=bitcast<f32>(ray.tRange.x);return out;}
 let first=packet.triangles.x+primitive*3u;
 let indices=vec3u(sdfFieldWord(first),sdfFieldWord(first+1u),sdfFieldWord(first+2u));
 if(any(indices>=vec3u(packet.positions.y))){out.state=2u;out.lower=bitcast<f32>(ray.tRange.x);return out;}
 let a=sdfSurfaceVertex(packet,indices.x);let b=sdfSurfaceVertex(packet,indices.y);let c=sdfSurfaceVertex(packet,indices.z);
 for(var axis=0u;axis<3u;axis++){
  if(!sdfSurfaceBitsUsable(a[axis]) || !sdfSurfaceBitsUsable(b[axis]) || !sdfSurfaceBitsUsable(c[axis])){out.state=2u;out.lower=bitcast<f32>(ray.tRange.x);return out;}
 }
 let lo=bitcast<vec3u>(min(bitcast<vec3f>(a),min(bitcast<vec3f>(b),bitcast<vec3f>(c))));
 let hi=bitcast<vec3u>(max(bitcast<vec3f>(a),max(bitcast<vec3f>(b),bitcast<vec3f>(c))));
 if(sdfSurfaceSegmentBoundsClear(segment,lo,hi)){return out;}
 let hit=sdfSurfaceTriangle(ray,a,b,c);
 out.state=hit.state;out.primitive=primitive;out.frontFace=hit.frontFace;
 // Unknown alpha can remove geometry, but cannot create a certified opaque hit.
 // Keep the actual intersection lower bound so only prior/equal unknown blocks.
 if(hit.state==1u && !sdfSurfacePrimitiveOpaque(packet,primitive)){out.state=2u;}
 out.reserved=(sdfFieldWord(packet.sidedness.x+(primitive>>5u))>>(primitive&31u))&1u;
 out.lower=hit.tLower;out.upper=hit.tUpper;return out;
}
fn sdfSurfaceLeafTriangle(packet:SdfSurfacePacket,slot:u32,ray:SdfSurfaceRay) -> SdfSurfaceTrace {
 var segment=sdfSurfaceSegmentEnclosure(ray);
 return sdfSurfaceLeafTrianglePrepared(packet,slot,ray,&segment);
}
fn sdfSurfacePrimitiveAxisPlane(packet:SdfSurfacePacket,primitive:u32,axis:u32) -> vec2u {
 if(packet.valid!=1u || primitive>=packet.triangles.y || axis>=3u){return vec2u(0u);}
 let first=packet.triangles.x+primitive*3u;
 let indices=vec3u(sdfFieldWord(first),sdfFieldWord(first+1u),sdfFieldWord(first+2u));
 if(any(indices>=vec3u(packet.positions.y))){return vec2u(0u);}
 let a=sdfFieldWord(packet.positions.x+indices.x*3u+axis);
 let b=sdfFieldWord(packet.positions.x+indices.y*3u+axis);
 let c=sdfFieldWord(packet.positions.x+indices.z*3u+axis);
 if(!sdfSurfaceBitsUsable(a) || a!=b || a!=c){return vec2u(0u);}
 return vec2u(1u,a);
}
// Both hits must come from this packet and the same original local ray.
// Certified intersections with one identical authored axis plane have the same
// exact parameter for each ray, even when their numeric intervals are not points.
// Numeric interval equality alone is never this certificate.
fn sdfSurfaceAcceptAxisTie(best:ptr<function,SdfSurfaceTrace>,hit:SdfSurfaceTrace,packet:SdfSurfacePacket) -> bool {
 if((*best).state!=1u || hit.state!=1u || hit.primitive==(*best).primitive ||
  hit.upper<(*best).lower || hit.lower>(*best).upper){return false;}
 // Preserve the existing exact-point/signed-zero path byte for byte.
 if((*best).lower==(*best).upper && hit.lower==hit.upper){return false;}
 if(!sdfSurfacePrimitiveOpaque(packet,(*best).primitive) || !sdfSurfacePrimitiveOpaque(packet,hit.primitive)){return false;}
 for(var axis=0u;axis<3u;axis++){
  let a=sdfSurfacePrimitiveAxisPlane(packet,(*best).primitive,axis);
  let b=sdfSurfacePrimitiveAxisPlane(packet,hit.primitive,axis);
  if(a.x==1u && b.x==1u && a.y==b.y){
   let lower=max((*best).lower,hit.lower);let upper=min((*best).upper,hit.upper);
   if(hit.primitive<(*best).primitive){
    let uncertain=(*best).uncertain;let hasUncertainty=(*best).hasUncertainty;
    *best=hit;(*best).uncertain=uncertain;(*best).hasUncertainty=hasUncertainty;
   }
   // Equal exact t is in both intervals. Never widen a bound already used to prune.
   (*best).lower=lower;(*best).upper=upper;
   return true;
  }
 }
 return false;
}
fn sdfSurfaceAccept(best:ptr<function,SdfSurfaceTrace>,hit:SdfSurfaceTrace) {
 if(hit.state==2u){(*best).uncertain=min((*best).uncertain,hit.lower);(*best).hasUncertainty=1u;return;}
 if(hit.state!=1u){return;}
 if((*best).state==0u || hit.upper<(*best).lower){
  let uncertain=(*best).uncertain;let hasUncertainty=(*best).hasUncertainty;
  *best=hit;(*best).uncertain=uncertain;(*best).hasUncertainty=hasUncertainty;return;
 }
 if(hit.lower>(*best).upper){return;}
 if(hit.primitive!=(*best).primitive){
  // This reducer visits one packet. Two certified point intersections at
  // exactly the same parameter are genuine ties, not interval overlap.
  // Choose the smaller primitive without discarding a prior unknown.
  if(hit.lower==hit.upper){
   if((*best).lower==(*best).upper){
    if(hit.lower==(*best).lower){
     if(hit.primitive<(*best).primitive){
      let uncertain=(*best).uncertain;let hasUncertainty=(*best).hasUncertainty;
      *best=hit;(*best).uncertain=uncertain;(*best).hasUncertainty=hasUncertainty;
     }
     return;
    }
   }
  }
  // A different primitive is never inferred from approximate overlap.
  (*best).uncertain=min((*best).uncertain,min(hit.lower,(*best).lower));(*best).hasUncertainty=1u;
 }
 (*best).lower=min((*best).lower,hit.lower);(*best).upper=min((*best).upper,hit.upper);
}
`,jt=6,Mt=`var<private> sdfSurfaceDeferredSiblings:array<vec4u,${jt}>;
fn sdfSurfaceNearRight(ray:SdfSurfaceRay,packet:SdfSurfacePacket,left:u32,right:u32)->bool{
 let lat=packet.nodes.x+8u*left;let rat=packet.nodes.x+8u*right;
 var estimate=vec2f(bitcast<f32>(ray.tRange.x));
 for(var axis=0u;axis<3u;axis++){
  let a=sdfFieldWord(lat+axis);let b=sdfFieldWord(lat+4u+axis);
  let c=sdfFieldWord(rat+axis);let e=sdfFieldWord(rat+4u+axis);
  if(!sdfSurfaceBitsUsable(a) || !sdfSurfaceBitsUsable(b) || !sdfSurfaceBitsUsable(c) || !sdfSurfaceBitsUsable(e)){return false;}
  let lo=bitcast<vec2f>(vec2u(a,c));let hi=bitcast<vec2f>(vec2u(b,e));
  if(any(lo>hi)){return false;}
  let o0=bitcast<f32>(ray.originLo[axis]);let o1=bitcast<f32>(ray.originHi[axis]);
  let d0=bitcast<f32>(ray.directionLo[axis]);let d1=bitcast<f32>(ray.directionHi[axis]);
  if(d0<=0.0 && d1>=0.0){
   if(d0!=0.0 || d1!=0.0 || any(vec2f(o1)<lo) || any(vec2f(o0)>hi)){return false;}
   continue;
  }
  let origin=0.5*o0+0.5*o1;let direction=0.5*d0+0.5*d1;
  let nearPlane=select(hi,lo,d0>0.0);
  let entry=(nearPlane-vec2f(origin))*(1.0/direction);
  if(!sdfSurfaceBitsUsable(bitcast<u32>(entry.x)) || !sdfSurfaceBitsUsable(bitcast<u32>(entry.y))){return false;}
  estimate=max(estimate,entry);
 }
 return estimate.y<estimate.x;
}
`;function T(e,t=!1,n=!1,r=!1,i=``){let a=(t,n)=>e?`return ${t}u;`:n;return`fn ${e?`sdfSurfaceBoundsRow`:`sdfSurfaceTraceRow`}(row:u32,world:SdfSurfaceRay,remaining:ptr<function,u32>${t?`,request:SdfSurfaceRootRequest,expected:vec4u,mask:u32,consumed:ptr<function,u32>,context:vec2u`:``}${n?`,contact:SdfSurfaceContact`:``}${r?`,seed:SdfSurfaceTrace`:``}) -> ${e?`u32`:`SdfSurfaceTrace`} {
 if(!sdfSurfaceRayUsable(world)){${a(2,`return SdfSurfaceTrace(2u,row,0xffffffffu,0u,0,0,0,0u,0u,1u);`)}}
 let last=bitcast<f32>(world.tRange.y);let first=bitcast<f32>(world.tRange.x);
 ${e?``:`var best=sdfSurfaceTraceEmpty(last);best.row=row;`}
 let packet=sdfSurfacePacket(row);
 if(packet.valid==0u){${a(2,`best.state=2u;best.lower=first;return best;`)}}
 let ray=sdfSurfaceLocalRay(world,sdfSurfaceInverse(row),packet.coefficients.yz);
 if(ray.valid==0u){${a(2,`best.state=2u;best.lower=first;return best;`)}}
 var segment=sdfSurfaceSegmentEnclosure(ray);
 var node=0u;${e?``:`var prefix=SdfSurfacePrefix(0,0u,0u);`}${r?`
 var pendingDepth=0u;`:``}
 loop {${r?`
  // Each frame stores left root, right root, parent escape, and left phase.
  while(pendingDepth>0u){
   let index=pendingDepth-1u;let frame=sdfSurfaceDeferredSiblings[index];
   let boundary=select(frame.z,frame.y,frame.w==1u);
   if(node<boundary){break;}
   if(node>boundary){best.state=2u;best.lower=first;return best;}
   if(frame.w==0u){sdfSurfaceDeferredSiblings[index].w=1u;node=frame.x;break;}
   pendingDepth--;node=frame.z;
  }`:``}
  if(node>=packet.nodes.y){break;}
${t?`  var paid=false;
  if(node==0u){
   let payment=sdfSurfaceRedeemRoot(row,world,request,expected,mask,remaining,consumed,context);
   if(payment==2u){best.state=2u;best.lower=first;return best;}
   paid=payment==1u;
  }
  if(!paid && !sdfSurfaceCharge(remaining)){best.state=3u;best.lower=first;return best;}`:`  if(!sdfSurfaceCharge(remaining)){${a(3,`best.state=3u;best.lower=first;return best;`)}}`}
  let at=packet.nodes.x+node*8u;
  let escape=sdfFieldWord(at+3u);let leaf=sdfFieldWord(at+7u);
${r?`  if(pendingDepth>0u){
   let frame=sdfSurfaceDeferredSiblings[pendingDepth-1u];
   let boundary=select(frame.z,frame.y,frame.w==1u);
   if(escape>boundary){best.state=2u;best.lower=first;return best;}
  }
`:``}  if(escape<=node || escape>packet.nodes.y){${a(2,`best.state=2u;best.lower=first;return best;`)}}
${i}  let lo=vec3u(sdfFieldWord(at),sdfFieldWord(at+1u),sdfFieldWord(at+2u));
  let hi=vec3u(sdfFieldWord(at+4u),sdfFieldWord(at+5u),sdfFieldWord(at+6u));
${e?`  if(!sdfIntervalVectorValid(sdfIntervalVector(lo,hi))){return 2u;}
`:``}  if(sdfSurfaceSegmentBoundsClear(&segment,lo,hi)){node=escape;continue;}
  let bounds=sdfSurfaceSlab(ray,lo,hi);
${r?`  if(seed.state==1u && bounds.certified==1u && bounds.near>seed.upper){node=escape;continue;}
`:``}${e?``:`  // A later node cannot resolve geometry before the earliest unknown.
  // Keep the closed boundary and unqualified slabs on the original path.
  var traversalLimit=best.upper;
  if(best.hasUncertainty==1u){traversalLimit=min(traversalLimit,best.uncertain);}
`}  if(bounds.certified==1u && (bounds.possible==0u || bounds.near>${e?`last`:`traversalLimit`})){node=escape;continue;}
${e?``:`  if(node==0u){${t?`
   if(paid && request.control.z==3u){prefix=SdfSurfacePrefix(bitcast<f32>(request.payload[2].z),request.payload[3].y,request.payload[2].w);}
   else{prefix=sdfSurfaceRootPrefix(row,packet,ray);}
   best.prefixSamples=prefix.samples;
  `:`prefix=sdfSurfaceRootPrefix(row,packet,ray);best.prefixSamples=prefix.samples;`}}
  // Strict far comparison preserves closed endpoints, primitive/facing identity
  // and every original slab/triangle input. Failure simply keeps the old path.
  if(prefix.valid==1u && bounds.certified==1u && bounds.far<prefix.end){node=escape;continue;}
`}  let count=leaf&3u;let start=leaf>>2u;
  if(count==0u){
   if(start>=packet.order.y || node+1u>=escape){${a(2,`best.state=2u;best.lower=first;return best;`)}}${r?`
   // Risky forks pay only a ranking lookahead. Both child visits retain their
   // original charges and exact geometry tests. A full stack keeps preorder.
   if(seed.state==0u && pendingDepth<${jt}u && *remaining>=2u && escape-node-1u>*remaining){
    let left=node+1u;let right=sdfFieldWord(packet.nodes.x+8u*left+3u);
    if(right>left && right<escape && sdfFieldWord(packet.nodes.x+8u*right+3u)==escape && sdfSurfaceNearRight(ray,packet,left,right)){
     sdfSurfaceDeferredSiblings[pendingDepth]=vec4u(left,right,escape,0u);
     pendingDepth++;node=right;continue;
    }
   }`:``}
   node++;continue;
  }
  if(count>2u || start>packet.order.y || count>packet.order.y-start || escape!=node+1u){${a(2,`best.state=2u;best.lower=first;return best;`)}}
${e?`  return 1u;`:`  for(var slot=0u;slot<count;slot++){
   if(!sdfSurfaceCharge(remaining)){${a(3,`best.state=3u;best.lower=first;return best;`)}}
${n?`   // Only the canonical construction's unique plane contact is excluded.
   // The original primitive address is not a BVH ordinal; every other face,
   // including faces of the same instance, retains its original charged query.
   if(contact.valid==1u && contact.row==row && sdfFieldWord(packet.order.x+start+slot)==contact.primitive){continue;}
`:``}${r?`   var hit:SdfSurfaceTrace;
   // The extra Screen test never pays this World visit. The charge above is
   // retained even when the already certified primitive math can be reused.
   if(seed.state==1u && seed.row==row && sdfFieldWord(packet.order.x+start+slot)==seed.primitive){hit=seed;}
   else{hit=sdfSurfaceLeafTrianglePrepared(packet,start+slot,ray,&segment);}`:`   let hit=sdfSurfaceLeafTrianglePrepared(packet,start+slot,ray,&segment);`}
   if(!sdfSurfaceAcceptAxisTie(&best,hit,packet)){sdfSurfaceAccept(&best,hit);}best.row=row;best.prefixSamples=prefix.samples;
  }
  node=escape;`}
 }
${e?` return 0u;`:` // Presence is independent of the bound: an unknown at the closed endpoint
 // must not collide with the empty trace's initial numeric bound.
 if(best.hasUncertainty==1u && best.uncertain<=best.upper){best.state=2u;best.lower=min(best.lower,best.uncertain);}
 return best;`}
}
`}function Nt(e){if(e===`bounds`)return At+T(!0);let t=At+T(!1);return e===`both`?t+T(!0):t}var Pt=Nt(`nearest`),Ft=Nt(`bounds`),It=Nt(`both`),Lt=At+Et+T(!1,!0),Rt=At+`struct SdfSurfaceContact { row:u32, primitive:u32, valid:u32 }
`+T(!1,!1,!0,!1,`  // A strict outward Card contact proves the charged root clear.
  if(contact.valid==2u && contact.row==row && first==0.0){return best;}
`),zt=At+`struct SdfSurfaceContact { row:u32, primitive:u32, valid:u32 }
`+Mt+T(!1,!1,!0,!0),Bt=new re().admit({ownerId:`forgeax::standard-pipeline-parameters`,revision:1,schema:ne.filter(e=>e.name!==`directMultiscatteringLut`&&e.name!==`planarReflection`&&!(e.type.startsWith(`texture`)&&ee.includes(e.name)))}),Vt=Bt.schema,Ht=Bt.derivedInterface,Ut=Ht.totalBytes;function Wt(e,t){let n=new Map(t.coordinateRecords.map(e=>[e.parameter,e]));return e.flatMap(e=>{if(Gt(e))return[e.name];if(e.type.startsWith(`texture`)){let t=n.get(e.name);if(t===void 0)throw Error(`missing coordinate record for ${e.name}`);return[t.transformMember,t.metadataMember,t.rotationMember]}return[]})}function Gt(e){return e.type===`f32`||e.type===`i32`||e.type===`u32`||e.type===`vec2`||e.type===`vec3`||e.type===`vec4`||e.type===`color`}function Kt(){return Wt(Vt,Ht)}var qt=[{semantic:`position`,location:0,format:`float32x3`},{semantic:`normal`,location:1,format:`float32x3`},{semantic:`uv`,location:2,format:`float32x2`},{semantic:`tangent`,location:3,format:`float32x4`}];function Jt(){return Ht.resourceBindings.flatMap(e=>e.kind!==`sampler`&&e.kind!==`texture`?[]:[{name:e.name,parameter:e.parameter??e.name,kind:e.kind,group:1,binding:e.binding}])}function Yt(e=!1,t=!1){let n=Jt(),r=Ht.coordinateRecords.map(e=>({parameter:e.parameter,set:0})),i=[...qt,...e?[{semantic:`skinIndex`,location:4,format:`uint16x4`},{semantic:`skinWeight`,location:5,format:`float32x4`}]:[],...t?[{semantic:`color`,location:13,format:`float32x4`}]:[]],a=`standard-pbr/${Ht.layoutIdentity}/address-16/vertex-contract-5/gbuffer-2${t?`/vertex-color`:``}`;return{gbuffer:`standard-gbuffer/2`,positionBounds:`standard-input`,directEntry:`vs_main`,sceneIndexEntry:`vs_scene_index`,tangentFrame32:{directEntry:`vs_main_packed`,sceneIndexEntry:`vs_scene_index_packed`,vertexInputs:[...i.filter(e=>e.semantic!==`normal`&&e.semantic!==`tangent`),{semantic:`tangentFrame`,location:14,format:`uint32`}]},materialRow:{byteLength:Ut,addressUnitBytes:16,fields:[...Kt()]},resourceSlots:n,uvSets:r,vertexInputs:i,alphaMask:{cutoff:`alphaCutoff`,source:`baseColor.a`},reflection:{layoutIdentity:a,resourceSlots:n,vertexInputs:i},receiptIdentity:a,generation:6}}function Xt(e){let t=s(e.schema),n=e.rowStride??(e.sceneIndexEntry===void 0?t.totalBytes:Math.max(16,t.totalBytes));if(!Number.isSafeInteger(n)||n<0||n%16!=0||n===0&&(e.sceneIndexEntry!==void 0||t.totalBytes!==0))throw RangeError(`material program row stride must be aligned; only an empty direct parameter region may be zero`);if(t.totalBytes>n)throw RangeError(`material program schema requires ${t.totalBytes} bytes, larger than the ${n}-byte GPU Scene page`);let r=t.resourceBindings.map(e=>({name:e.name,parameter:e.parameter??e.name,kind:e.kind,group:1,binding:e.binding})),i=t.coordinateRecords.map(e=>({parameter:e.parameter,set:0})),a=e.vertexInputs.map(e=>`${e.semantic}@${e.location}:${e.format}`).join(`|`),o=e.layoutIdentity??`material-program/${t.layoutIdentity}/row-${n}${e.sceneIndexEntry===void 0?``:`/address-16`}/vertex-${a}${e.positionBounds===void 0?``:`/position-standard-input`}`,c=e.alphaMask??{cutoff:``,source:``};return{...e.positionBounds===void 0?{}:{positionBounds:e.positionBounds},directEntry:e.directEntry,...e.sceneIndexEntry===void 0?{}:{sceneIndexEntry:e.sceneIndexEntry},materialRow:{byteLength:n,...e.sceneIndexEntry===void 0?{}:{addressUnitBytes:16},fields:[...Wt(e.schema,t)]},resourceSlots:r,uvSets:i,vertexInputs:[...e.vertexInputs],alphaMask:c,reflection:{layoutIdentity:o,resourceSlots:r,vertexInputs:[...e.vertexInputs]},receiptIdentity:o,generation:5,...e.surface===void 0?{}:{surface:e.surface}}}var Zt=0,Qt=ne.filter(e=>e.name!==`directMultiscatteringLut`&&e.name!==`planarReflection`&&e.name!==`flatShading`),$t=`64000`,en=`64004`,tn=2**32,nn=`64001`,rn=`64002`,an=`LOD_DITHER`,on=`CLIPPING_PLANES`,sn=1,cn=2,ln=48,un=48+ee.length*2,dn=36,fn=37,pn=Qt.filter(e=>e.type===`texture2d`).map(e=>e.name),E=new Map(pn.map((e,t)=>[e,2**t])),mn=[{target:`metallicTexture`,sources:[`metallicRoughnessTexture`]},{target:`roughnessTexture`,sources:[`baseColorTexture`,`metallicRoughnessTexture`,`metallicTexture`]},{target:`alphaTexture`,sources:[`baseColorTexture`,`metallicRoughnessTexture`,`metallicTexture`]}],hn=(()=>{let e=E.size;return mn.map(t=>{let n=Math.ceil(Math.log2(t.sources.length+1)),r={...t,shift:e,width:n};return e+=n,r})})(),D=hn.reduce((e,t)=>Math.max(e,t.shift+t.width),E.size),gn=[...hn,{target:`occlusionTexture`,sources:[`metallicRoughnessTexture`],shift:32,width:1}],_n=[{mode:`shared-transmission`,resource:`transmissionTexture`,sampler:`transmissionSampler`,host:`metallicTexture`},{mode:`shared-transmission`,resource:`thicknessTexture`,sampler:`thicknessSampler`,host:`roughnessTexture`},{mode:`parallax`,resource:`displacementTexture`,host:`metallicTexture`}],vn=_n.filter(e=>e.mode===`shared-transmission`),yn=_n.find(e=>e.mode===`parallax`);function bn(e){return e(`displacementTexture`)&&e(`displacementMode`)&&e(`normalTexture`)&&e(yn.host)}var xn=`PARALLAX_HEIGHT_FRAGMENT_AVAILABLE`,Sn=`TRANSMISSION_SHARED_SLOTS`;function Cn(e){return`${e.replace(/([a-z0-9])([A-Z])/g,`$1_$2`).toUpperCase()}_AVAILABLE`}function wn(e,t){let n=new Set(t.map(e=>e.name)),r=Object.fromEntries([...E].map(([t,r])=>[Cn(t),n.has(t)&&O(e,r)]));r.BUMP_TEXTURE_AVAILABLE&&n.has(`normalTexture`)&&(r.NORMAL_TEXTURE_AVAILABLE=!0);let i=bn(e=>n.has(e))&&O(e,Pn);return r[xn]=i,i&&(r.METALLIC_TEXTURE_AVAILABLE=!0),r.STANDARD_SURFACE_PACKED_ORM=e>=tn&&n.has(`occlusionTexture`)&&r.METALLIC_ROUGHNESS_TEXTURE_AVAILABLE===!0,r.STANDARD_SURFACE_PACKED_ORM&&(r.OCCLUSION_TEXTURE_AVAILABLE=!1),r}function Tn(e){if(e?.TRANSMISSION_AVAILABLE!==!0||e.PROJECTOR_AVAILABLE!==!1||e.EXTENDED_LIGHTING_AVAILABLE!==!1)return{};let t={[Sn]:!0};for(let e of vn)t[Cn(e.host)]=!1;return t[xn]=!1,t}function En(e,t=`surface`){return e?.STANDARD_LEAN_INPUTS===!0?{STANDARD_SINGLE_UV_SET:!0,...t===`shadow-caster`?{STANDARD_TANGENT_INPUT_UNUSED:!0}:{},STANDARD_OBJECT_BASIS_UNUSED:!0,STANDARD_OBJECT_POSITION_UNUSED:!0}:{}}function Dn(e){return!O(e,Mn)&&!O(e,Nn)&&!O(e,Pn)}function On(e){return vn.map(e=>e.host).filter(t=>(e&(E.get(t)??0))!==0)}function kn(e,t){let n=t,r=1;for(let t of pn)e[t]!==void 0&&(n|=r),r*=2;return n}function An(e){let t=0;for(let n of e)n.default!==void 0&&(t|=E.get(n.name)??0);return t}function jn(e){let t=0;for(let n of e)n.type===`texture2d`&&(t|=E.get(n.name)??0);return t}var Mn=2**D,Nn=2**(D+1),Pn=2**(D+2);if(D+3>32)throw Error(`Standard pipeline override mask needs ${D+3} bits; the WGSL override is u32`);function O(e,t){return Math.floor(e/t)%2==1}var Fn=hn.find(({target:e})=>e===`alphaTexture`),In=Fn===void 0?0:2**Fn.shift,Ln=(E.get(`displacementTexture`)??0)|Pn,Rn=(E.get(`baseColorTexture`)??0)|(E.get(`alphaTexture`)??0)|Ln;function zn(e){return(e&Ln)>>>0}function Bn(e,t=!1){let n=Fn!==void 0&&Math.floor(e/In)%2**Fn.width==1;return((e&(t?Rn|Mn:Rn))>>>0)+(n?In:0)}function Vn(e){let t=e(`triplanarSpace`),n=e(`normalMapSpace`);return(typeof t==`number`&&t>.5?Mn:0)+(typeof n==`number`&&n>.5?Nn:0)+(e(`displacementMode`)===te.parallax?Pn:0)}function Hn(e,t){let n=0;for(let r of gn)if((e&(E.get(r.target)??0))!==0){for(let[i,a]of r.sources.entries())if((e&(E.get(a)??0))!==0&&t(a,r.target)){n+=(i+1)*2**r.shift;break}}return n}var Un=Vt,Wn=[`baseColor`,`metallic`,`roughness`,`metallicChannel`,`roughnessChannel`,`aoChannel`,`extraChannel`,`emissive`,`emissiveIntensity`,`occlusionStrength`,`alphaCutoff`,`clearcoat`,`clearcoatRoughness`,`specularTint`,`normalScale`,`transmission`,`ior`,`thickness`,`attenuationColor`,`attenuationDistance`],Gn=[`baseColorTexture`,`metallicRoughnessTexture`,`normalTexture`,`specularTintTexture`,`emissiveTexture`,`occlusionTexture`,`transmissionTexture`,`thicknessTexture`];function Kn(e){let t=Qt.find(t=>t.name===e);if(t!==void 0)return t;if(e===`specularTint`)return{name:e,type:`vec3`,colorSpace:`srgb`,default:[1,1,1]};if(e===`specularTintTexture`)return{name:e,type:`texture2d`};throw Error(`Particle Standard Surface schema field is missing: ${e}`)}var qn=Object.freeze([...Wn.map(Kn),...Gn.map(Kn)]),Jn=Yt(),Yn=Yt(!0),Xn=[{name:`baseColor`,type:`color`,default:[1,1,1,1]},{name:`alphaCutoff`,type:`f32`,default:0},{name:`alphaHash`,type:`f32`,default:0},{name:`shadowAlphaMode`,type:`f32`,default:0},{name:`alphaMode`,type:`f32`,default:0},{name:`alphaToCoverage`,type:`f32`,default:0},{name:`shading`,type:`f32`,default:0},{name:`alphaChannel`,type:`f32`,default:1},{name:`baseColorTexture`,type:`texture2d`},{name:`alphaTexture`,type:`texture2d`}],Zn=new re().admit({ownerId:`forgeax::sprite`,revision:2,schema:[{name:`colorTint`,type:`vec4`,colorSpace:`srgb`,default:[1,1,1,1]},{name:`region`,type:`vec4`,default:[0,0,1,1]},{name:`pivotAndSize`,type:`vec4`,default:[.5,.5,1,1]},{name:`slicesAndMode`,type:`vec4`,default:[0,0,0,0]},{name:`flipX`,type:`f32`,default:0},{name:`flipY`,type:`f32`,default:0},{name:`baseColorTexture`,type:`texture2d`}]}).schema,Qn=[{name:`tintColor`,type:`color`,default:[1,1,1,1]},{name:`distanceRange`,type:`vec4`,default:[4,512,512,0]},{name:`baseColorTexture`,type:`texture2d`}],k=class extends Error{name=`ShaderError`;code;expected;hint;lineNum;linePos;detail;constructor(e){super(e.message),this.code=e.code,this.expected=e.expected,this.hint=e.hint,this.lineNum=e.lineNum,this.linePos=e.linePos,this.detail=e.detail}};function A(e){return new k({code:`manifest-malformed`,expected:`manifest.json parses + every entry has {hash, wgsl, glsl, bindings}`,message:e.message,hint:e.hint,detail:{code:`manifest-malformed`,...e.reason===void 0?{}:{reason:e.reason}}})}function j(e){return new k({code:`shader-not-found`,expected:`manifest.entries contains entry with hash '${e.hash}'`,message:`ShaderRegistry: hash '${e.hash}' not present in manifest`,hint:e.hint})}function $n(e){return new k({code:`material-shader-not-found`,expected:`ShaderRegistry has registered identifiers: [${e.expected.join(`, `)}]`,message:`ShaderRegistry: material shader identifier '${e.identifier}' not registered`,hint:e.hint,detail:{code:`material-shader-not-found`,identifier:e.identifier,registeredShaderIds:e.expected}})}var er={source:`Three.js`,revision:`r184`,sourceUrl:`https://github.com/mrdoob/three.js/blob/r184/examples/jsm/lights/RectAreaLightTexturesLib.js`,upstreamData:`selfshadow/ltc_code fit/results/ltc.js`,generator:`deterministic Three.js source-array to rgba16float conversion`,inputSha256:{lambert:`cf5cf21e5c112d2095c7e2418cb0a1ac54636e275d73e42f3453646c67f26814`,ggx:`3b1b09080b26104498db277c14fc1733786465c6958e7a8403d688b1e24c2ff5`}},tr=64,nr=64,rr=new Uint16Array([15360,0,0,335,15360,0,0,4128,15360,0,0,6176,15360,0,0,7332,15360,0,0,8224,15360,0,0,8819,15360,0,0,9380,15360,0,0,9810,15360,0,0,10272,15360,0,0,10553,15360,0,0,10867,15360,0,0,11214,15360,0,0,11429,15360,0,0,11636,15360,0,0,11859,15360,0,0,12099,15360,0,0,12322,15360,0,0,12458,15360,0,0,12603,15360,0,0,12757,15360,0,0,12918,15360,0,0,13085,15360,0,0,13245,15360,0,0,13362,15360,0,0,13458,15360,0,0,13558,15360,0,0,13661,15360,0,0,13768,15360,0,0,13874,15360,0,0,13978,15360,0,0,14082,15360,0,0,14200,15360,0,0,14317,15360,0,0,14384,15360,0,0,14438,15360,0,0,14499,15360,0,0,14558,15360,0,0,14614,15360,0,0,14673,15360,0,0,14731,15360,0,0,14785,15360,0,0,14843,15360,0,0,14897,15360,0,0,14949,15360,0,0,15002,15360,0,0,15051,15360,0,0,15100,15360,0,0,15145,15360,0,0,15191,15360,0,0,15232,15360,0,0,15274,15360,0,0,15312,15360,0,0,15349,15360,0,0,15371,15360,0,0,15387,15360,0,0,15402,15360,0,0,15417,15360,0,0,15430,15360,0,0,15442,15360,0,0,15454,15360,0,0,15464,15360,0,0,15474,15360,0,0,15482,15360,0,0,15491,15359,32775,9662,335,15358,32957,9662,4128,15358,33526,9662,6176,15358,34475,9662,7332,15358,35309,9662,8224,15358,36001,9662,8818,15358,36523,9662,9380,15358,37002,9662,9809,15358,37357,9662,10272,15358,37761,9662,10552,15358,38049,9662,10866,15358,38299,9662,11213,15358,38572,9662,11428,15358,38868,9662,11635,15358,39050,9662,11858,15358,39223,9662,12098,15358,39407,9662,12321,15358,39603,9662,12458,15359,39810,9662,12603,15359,39981,9662,12756,15358,40091,9662,12917,15358,40179,9661,13084,15359,40099,9654,13244,15358,40451,9662,13361,15358,40586,9661,13457,15358,40723,9661,13557,15359,40857,9659,13661,15358,40966,9657,13767,15359,41e3,9652,13874,15358,40984,9640,13977,15359,41184,9653,14082,15359,41235,9647,14199,15359,41258,9636,14316,15359,41242,9621,14383,15359,41312,9614,14438,15359,41432,9615,14498,15359,41401,9590,14558,15359,41347,9559,14614,15359,41530,9569,14672,15358,41456,9530,14730,15359,41451,9501,14785,15359,41523,9485,14842,15359,41387,9429,14896,15359,41539,9427,14949,15359,41382,9358,15001,15359,41442,9333,15050,15359,41324,9269,15099,15359,41325,9228,15145,15359,41220,9109,15190,15359,41203,9012,15233,15359,41075,8865,15273,15359,41072,8771,15311,15359,40830,8596,15348,15359,40893,8514,15371,15359,40442,8319,15387,15359,40567,8252,15402,15359,40093,7912,15417,15359,40186,7772,15430,15359,39576,7397,15442,15359,39556,7209,15454,15360,38891,6591,15464,15359,38475,6161,15474,15359,37147,4996,15482,15360,32785,15,15491,15355,32783,10685,334,15355,33147,10685,4126,15355,34284,10685,6174,15355,35497,10685,7330,15355,36332,10685,8222,15355,37024,10685,8815,15355,37545,10685,9378,15355,38024,10685,9806,15355,38380,10685,10270,15355,38783,10685,10550,15355,39072,10685,10864,15355,39321,10685,11210,15355,39594,10685,11426,15355,39891,10685,11633,15355,40073,10685,11856,15355,40245,10685,12095,15355,40429,10685,12319,15355,40625,10685,12456,15355,40832,10685,12601,15355,41004,10685,12754,15355,41114,10684,12914,15355,41200,10683,13081,15356,41145,10677,13240,15355,41474,10684,13360,15356,41608,10684,13456,15356,41745,10683,13555,15356,41878,10682,13659,15356,41988,10680,13765,15356,42021,10674,13871,15356,42004,10663,13974,15356,42165,10671,14080,15356,42257,10670,14196,15356,42280,10660,14313,15356,42263,10643,14381,15356,42340,10638,14438,15356,42453,10637,14497,15356,42422,10613,14556,15356,42422,10592,14613,15356,42540,10588,14671,15356,42476,10553,14729,15356,42491,10528,14785,15356,42543,10509,14840,15356,42458,10461,14895,15357,42501,10436,14948,15357,42422,10384,15e3,15357,42422,10347,15050,15357,42358,10293,15098,15357,42322,10246,15145,15357,42260,10137,15189,15357,42199,10024,15232,15357,42131,9906,15272,15358,42053,9779,15311,15358,41973,9651,15348,15358,41788,9515,15371,15358,41631,9383,15387,15358,41419,9239,15402,15358,41263,9008,15416,15359,41033,8712,15430,15359,40804,8457,15442,15359,40364,8159,15453,15359,40031,7659,15464,15359,39324,7083,15474,15360,38297,6058,15483,15359,659,33253,15491,15351,32790,11340,334,15350,33335,11340,4123,15350,34927,11340,6171,15350,36093,11340,7327,15350,36975,11340,8219,15350,37614,11340,8811,15350,38141,11340,9375,15350,38602,11340,9802,15350,39023,11340,10268,15350,39325,11340,10547,15350,39662,11340,10860,15350,39985,11340,11205,15350,40189,11340,11423,15350,40411,11340,11629,15350,40651,11340,11851,15350,40909,11340,12090,15350,41072,11340,12317,15350,41219,11340,12453,15350,41374,11340,12597,15350,41536,11340,12750,15350,41699,11339,12910,15350,41822,11339,13076,15350,41817,11335,13236,15350,42100,11339,13358,15350,42212,11339,13453,15351,42314,11339,13552,15351,42413,11338,13655,15351,42498,11336,13761,15351,42545,11332,13867,15351,42556,11325,13971,15351,42741,11328,14078,15351,42899,11329,14191,15351,42932,11321,14308,15352,42915,11309,14379,15352,43020,11306,14436,15352,43094,11304,14494,15352,43076,11286,14553,15352,43094,11273,14611,15352,43141,11264,14668,15352,43127,11221,14726,15352,43136,11184,14783,15353,43145,11144,14838,15353,43129,11090,14893,15353,43116,11035,14946,15353,43106,10978,14997,15353,43068,10907,15048,15353,43047,10839,15096,15354,42988,10757,15143,15354,42921,10677,15188,15354,42804,10588,15231,15354,42720,10499,15271,15355,42579,10400,15310,15355,42490,10310,15347,15356,42335,10170,15371,15356,42233,9979,15387,15357,42072,9765,15402,15357,41932,9571,15416,15358,41607,9362,15430,15358,41355,9106,15442,15359,41044,8690,15454,15359,40588,8304,15464,15359,39998,7629,15474,15359,38975,6575,15483,15360,1459,33670,15491,15343,32797,11703,332,15343,33523,11703,4120,15343,35302,11703,6168,15343,36515,11703,7323,15343,37350,11703,8216,15343,38044,11703,8805,15343,38563,11703,9371,15343,39044,11703,9797,15343,39398,11703,10264,15343,39800,11703,10542,15343,40092,11703,10854,15343,40340,11703,11198,15343,40611,11703,11419,15343,40907,11703,11624,15343,41093,11703,11846,15343,41264,11703,12084,15343,41447,11703,12313,15343,41642,11703,12449,15343,41849,11703,12593,15343,42024,11703,12745,15343,42132,11703,12904,15343,42207,11702,13068,15343,42241,11699,13231,15343,42449,11701,13355,15344,42625,11703,13449,15344,42761,11702,13548,15344,42892,11701,13650,15344,43003,11699,13755,15344,43034,11693,13861,15344,43064,11687,13966,15344,43163,11687,14074,15345,43271,11689,14185,15345,43292,11678,14301,15345,43302,11665,14375,15345,43366,11658,14433,15346,43437,11652,14491,15346,43446,11634,14549,15346,43472,11617,14608,15347,43502,11599,14665,15347,43526,11578,14722,15347,43520,11551,14779,15348,43514,11520,14835,15348,43523,11490,14889,15348,43480,11449,14943,15348,43476,11412,14995,15349,43424,11364,15045,15349,43393,11319,15094,15350,43338,11266,15141,15350,43283,11158,15186,15350,43224,11046,15229,15351,43147,10923,15270,15352,43082,10801,15309,15353,42970,10666,15346,15353,42831,10542,15370,15354,42620,10398,15387,15355,42478,10271,15402,15356,42258,10016,15416,15357,42102,9756,15430,15357,41788,9476,15442,15358,41451,9216,15454,15358,41035,8670,15464,15359,40397,8145,15474,15359,39303,7033,15483,15360,1046,33303,15491,15333,32805,12064,331,15334,33709,12064,4115,15334,35674,12064,6163,15334,36899,12064,7317,15334,37722,12064,8211,15334,38334,12064,8798,15334,38947,12064,9365,15334,39329,12064,9789,15334,39770,12064,10259,15334,40103,12064,10536,15334,40383,12064,10846,15334,40692,12064,11189,15334,40995,12064,11414,15334,41179,12064,11618,15334,41378,12064,11839,15334,41592,12064,12076,15334,41820,12064,12308,15334,42023,12064,12443,15334,42152,12064,12587,15334,42286,12064,12738,15334,42419,12064,12897,15334,42502,12062,13059,15334,42582,12059,13223,15334,42799,12061,13352,15335,43021,12063,13443,15335,43106,12063,13542,15335,43187,12061,13644,15335,43254,12058,13749,15335,43287,12051,13853,15336,43347,12045,13960,15336,43452,12044,14068,15336,43569,12044,14178,15337,43608,12033,14292,15337,43644,12019,14371,15338,43710,12009,14429,15338,43772,11997,14487,15338,43823,11981,14544,15339,43847,11958,14603,15340,43861,11933,14661,15340,43904,11909,14718,15341,43900,11874,14775,15341,43893,11836,14831,15342,43898,11799,14885,15342,43861,11749,14939,15343,43832,11700,14992,15343,43798,11645,15042,15345,43733,11584,15091,15345,43683,11521,15138,15346,43597,11450,15184,15346,43530,11380,15227,15347,43432,11304,15268,15348,43349,11192,15308,15349,43243,11029,15345,15350,43142,10867,15370,15351,43031,10697,15386,15353,42825,10527,15402,15354,42603,10361,15416,15355,42358,10135,15429,15356,42129,9800,15442,15357,41785,9464,15453,15358,41324,9053,15464,15359,40729,8404,15474,15359,39673,7360,15483,15360,1831,34660,15491,15325,32812,12356,329,15323,33893,12354,4109,15323,35941,12354,6157,15323,37106,12354,7311,15323,37989,12354,8205,15323,38623,12354,8789,15323,39154,12354,9359,15323,39611,12354,9781,15323,40037,12354,10253,15323,40336,12354,10529,15323,40671,12354,10837,15323,41e3,12354,11178,15323,41202,12354,11407,15323,41422,12354,11610,15323,41660,12354,11830,15323,41916,12354,12065,15323,42086,12354,12302,15323,42231,12354,12437,15323,42385,12354,12579,15323,42545,12354,12730,15323,42702,12354,12888,15323,42789,12353,13048,15323,42923,12352,13214,15324,43080,12352,13348,15324,43224,12354,13437,15324,43325,12354,13535,15324,43420,12353,13637,15325,43498,12351,13740,15325,43543,12347,13844,15325,43628,12344,13952,15326,43740,12343,14060,15326,43857,12341,14169,15327,43925,12336,14281,15327,43984,12329,14366,15328,44041,12322,14425,15329,44068,12314,14482,15329,44108,12305,14539,15330,44124,12292,14598,15331,44132,12265,14656,15332,44152,12236,14713,15333,44156,12197,14769,15334,44152,12152,14826,15335,44145,12102,14881,15336,44137,12049,14934,15337,44109,11986,14987,15337,44092,11922,15038,15340,44054,11847,15088,15340,44010,11772,15135,15341,43927,11690,15180,15343,43827,11603,15225,15343,43734,11515,15266,15345,43607,11420,15306,15346,43503,11327,15343,15347,43364,11188,15369,15349,43245,10993,15386,15350,43101,10788,15401,15352,42932,10588,15416,15353,42638,10380,15429,15355,42362,10116,15442,15356,42071,9718,15454,15357,41597,9324,15464,15358,41027,8651,15474,15359,39988,7606,15483,15360,2290,34766,15491,15309,32819,12531,327,15309,34075,12531,4102,15309,36123,12531,6150,15309,37311,12531,7303,15309,38171,12531,8198,15309,38907,12531,8778,15309,39359,12531,9351,15309,39890,12531,9770,15309,40220,12531,10246,15309,40567,12531,10520,15309,40955,12531,10827,15309,41172,12531,11165,15309,41407,12531,11400,15309,41663,12531,11601,15309,41939,12531,11819,15309,42110,12531,12053,15310,42268,12531,12296,15310,42437,12531,12429,15310,42615,12531,12571,15310,42801,12531,12720,15310,42980,12531,12877,15310,43048,12529,13036,15310,43135,12529,13202,15311,43257,12529,13342,15311,43418,12531,13430,15311,43540,12530,13527,15312,43650,12529,13628,15312,43737,12527,13730,15312,43804,12523,13835,15313,43906,12520,13942,15314,44024,12518,14050,15314,44086,12515,14159,15315,44138,12511,14269,15316,44175,12503,14360,15317,44208,12494,14418,15318,44239,12484,14476,15319,44282,12474,14533,15320,44305,12460,14591,15322,44318,12442,14650,15323,44332,12423,14707,15324,44344,12402,14763,15326,44339,12376,14820,15327,44328,12346,14875,15329,44321,12316,14929,15331,44292,12272,14982,15333,44264,12194,15034,15334,44233,12111,15083,15336,44182,12020,15131,15337,44141,11927,15177,15339,44079,11824,15222,15340,44014,11720,15264,15341,43882,11612,15303,15343,43742,11501,15341,15344,43601,11389,15368,15346,43441,11271,15385,15347,43294,11052,15401,15349,43124,10807,15415,15351,42932,10579,15429,15353,42586,10338,15442,15355,42265,9972,15453,15356,41868,9511,15464,15358,41220,8897,15474,15359,40155,7823,15483,15359,1495,34509,15492,15294,32827,12705,324,15294,34255,12705,4093,15294,36303,12705,6141,15294,37513,12705,7294,15294,38351,12705,8189,15294,39050,12705,8766,15294,39561,12705,9342,15294,40051,12705,9758,15294,40399,12705,10238,15294,40795,12705,10510,15294,41098,12705,10814,15294,41342,12705,11150,15294,41610,12705,11391,15294,41900,12705,11591,15294,42099,12705,11807,15294,42268,12705,12039,15295,42448,12705,12288,15295,42640,12705,12420,15295,42842,12705,12561,15295,43030,12705,12709,15295,43128,12705,12864,15295,43199,12704,13022,15296,43302,12703,13188,15296,43434,12703,13336,15296,43602,12704,13423,15297,43753,12705,13518,15297,43875,12703,13617,15298,43968,12701,13719,15298,44047,12697,13823,15299,44106,12694,13930,15300,44168,12691,14039,15301,44225,12686,14147,15301,44290,12682,14256,15303,44340,12675,14353,15304,44372,12664,14411,15305,44410,12653,14469,15307,44453,12641,14526,15309,44485,12626,14584,15311,44502,12606,14643,15313,44510,12583,14700,15315,44526,12560,14757,15318,44524,12531,14813,15319,44512,12498,14869,15322,44496,12461,14923,15325,44476,12422,14976,15327,44436,12376,15028,15329,44401,12330,15078,15331,44349,12269,15127,15333,44293,12158,15173,15335,44236,12047,15218,15337,44160,11925,15261,15338,44093,11803,15300,15340,43985,11675,15339,15341,43828,11547,15367,15343,43649,11416,15384,15345,43471,11283,15400,15347,43288,11035,15415,15349,43102,10767,15429,15351,42823,10497,15442,15354,42443,10223,15454,15356,42065,9701,15464,15357,41394,9143,15474,15359,40337,8085,15484,15360,2384,34538,15492,15277,32834,12876,321,15277,34432,12876,4076,15277,36480,12877,6124,15277,37712,12876,7284,15277,38528,12876,8172,15277,39188,12876,8752,15277,39760,12876,9332,15277,40186,12876,9744,15277,40576,12876,10220,15277,40989,12876,10499,15277,41236,12877,10800,15277,41509,12877,11133,15277,41808,12877,11381,15277,42059,12877,11579,15277,42234,12877,11794,15277,42423,12877,12024,15277,42625,12877,12270,15277,42839,12877,12410,15278,43037,12877,12549,15278,43154,12877,12696,15278,43258,12876,12849,15278,43347,12875,13007,15279,43467,12874,13173,15279,43609,12874,13328,15279,43784,12875,13415,15280,43961,12876,13507,15280,44063,12875,13606,15281,44114,12872,13707,15282,44175,12868,13811,15283,44241,12865,13917,15284,44305,12861,14025,15285,44364,12856,14133,15286,44438,12851,14242,15288,44500,12844,14345,15290,44535,12832,14403,15292,44579,12820,14461,15294,44619,12806,14519,15296,44658,12789,14576,15299,44683,12769,14634,15302,44691,12743,14692,15305,44703,12715,14749,15309,44708,12684,14806,15311,44692,12647,14861,15315,44674,12606,14917,15319,44651,12561,14970,15321,44610,12510,15022,15324,44564,12457,15073,15327,44516,12402,15121,15329,44447,12339,15169,15331,44383,12262,15214,15333,44304,12129,15257,15335,44219,11990,15297,15337,44135,11850,15336,15338,44038,11703,15366,15340,43862,11559,15384,15342,43653,11409,15400,15344,43454,11259,15415,15347,43240,10955,15429,15349,43031,10656,15441,15352,42624,10355,15454,15355,42203,9882,15464,15357,41567,9305,15475,15358,40521,8255,15484,15360,2841,35017,15493,15257,32840,13045,318,15258,34606,13045,4056,15258,36654,13045,6104,15258,37898,13045,7273,15258,38702,13045,8152,15258,39324,13045,8737,15258,39946,13045,9321,15258,40319,13045,9729,15258,40750,13045,10200,15258,41099,13045,10487,15258,41372,13045,10785,15258,41673,13045,11115,15258,41994,13045,11370,15258,42173,13045,11566,15258,42367,13045,11778,15258,42576,13045,12007,15258,42798,13045,12251,15258,43021,13045,12399,15259,43146,13045,12537,15259,43275,13045,12682,15259,43382,13045,12833,15260,43495,13044,12991,15260,43629,13043,13155,15260,43783,13043,13319,15261,43964,13044,13406,15261,44097,13045,13495,15262,44169,13043,13593,15263,44230,13040,13693,15264,44301,13037,13797,15265,44373,13033,13903,15267,44439,13029,14010,15268,44505,13023,14118,15270,44583,13018,14227,15272,44654,13011,14337,15274,44699,12999,14394,15277,44745,12985,14452,15280,44783,12969,14510,15283,44828,12951,14568,15288,44859,12930,14625,15291,44871,12902,14684,15295,44877,12870,14741,15299,44884,12836,14798,15304,44872,12795,14853,15308,44849,12749,14909,15312,44821,12699,14963,15316,44785,12644,15016,15319,44729,12583,15067,15323,44673,12520,15116,15325,44604,12453,15163,15328,44524,12382,15209,15330,44446,12309,15253,15331,44349,12175,15294,15333,44255,12019,15333,15335,44151,11862,15365,15337,44044,11698,15382,15340,43836,11535,15399,15342,43606,11369,15414,15344,43377,11144,15428,15347,43141,10811,15442,15350,42810,10480,15453,15354,42333,10069,15465,15356,41761,9427,15475,15358,40677,8374,15484,15359,2213,33871,15493,15228,32847,13201,315,15237,34776,13210,4034,15237,36824,13210,6082,15237,37993,13210,7261,15237,38872,13210,8130,15237,39457,13210,8720,15237,40041,13210,9309,15237,40449,13210,9713,15237,40920,13210,10178,15237,41206,13210,10473,15237,41505,13210,10768,15237,41834,13210,11094,15237,42089,13210,11357,15237,42286,13210,11552,15237,42497,13210,11762,15237,42725,13210,11987,15237,42968,13210,12229,15237,43117,13210,12387,15238,43253,13210,12523,15238,43392,13210,12667,15238,43508,13210,12816,15239,43639,13209,12972,15239,43788,13208,13136,15240,43954,13208,13306,15241,44087,13209,13395,15241,44192,13210,13484,15242,44272,13208,13579,15243,44344,13206,13678,15244,44423,13202,13781,15246,44501,13199,13887,15248,44569,13193,13993,15249,44644,13187,14101,15251,44724,13181,14210,15255,44798,13174,14320,15257,44860,13163,14385,15261,44906,13148,14443,15265,44948,13130,14501,15269,44992,13110,14558,15274,45029,13087,14615,15279,45048,13058,14674,15284,45051,13023,14732,15289,45056,12984,14789,15296,45050,12942,14845,15302,45023,12891,14901,15306,44990,12835,14955,15312,44950,12774,15008,15314,44893,12709,15060,15318,44827,12637,15110,15322,44759,12565,15158,15323,44670,12487,15204,15327,44580,12406,15248,15329,44481,12324,15290,15330,44372,12188,15330,15333,44264,12015,15364,15334,44144,11839,15382,15337,44019,11659,15398,15339,43767,11478,15414,15342,43515,11298,15428,15345,43255,10968,15441,15349,42989,10605,15454,15352,42469,10245,15465,15355,41929,9547,15475,15358,40864,8499,15485,15360,3039,34030,15494,15202,32854,13335,312,15214,34879,13341,4010,15214,36927,13341,6058,15214,38087,13341,7248,15214,38975,13341,8106,15214,39586,13341,8701,15214,40135,13341,9296,15214,40577,13341,9694,15214,41023,13341,10155,15214,41312,13341,10458,15214,41634,13341,10749,15214,41987,13341,11072,15214,42183,13341,11344,15214,42395,13341,11536,15214,42625,13341,11744,15214,42871,13341,11967,15214,43071,13341,12205,15215,43211,13342,12373,15215,43358,13342,12508,15215,43506,13342,12650,15216,43633,13341,12798,15216,43781,13341,12953,15217,43943,13341,13115,15218,44076,13341,13283,15218,44175,13341,13384,15219,44281,13341,13471,15220,44371,13341,13564,15221,44456,13339,13663,15223,44543,13338,13765,15224,44625,13336,13869,15227,44699,13333,13975,15229,44781,13330,14083,15232,44863,13327,14191,15236,44941,13323,14301,15239,45017,13317,14374,15244,45059,13307,14432,15248,45083,13288,14490,15253,45105,13266,14548,15259,45125,13241,14605,15266,45137,13212,14663,15272,45140,13174,14722,15279,45139,13131,14779,15286,45137,13084,14836,15292,45125,13028,14892,15298,45106,12968,14947,15305,45084,12903,15001,15309,45056,12832,15053,15314,44983,12753,15103,15319,44906,12673,15152,15321,44816,12589,15199,15323,44714,12501,15244,15326,44610,12414,15286,15327,44492,12321,15327,15330,44372,12166,15362,15332,44244,11974,15380,15334,44112,11781,15397,15336,43925,11586,15413,15339,43645,11390,15428,15343,43371,11123,15441,15347,43085,10726,15454,15351,42612,10339,15465,15355,42040,9665,15475,15358,41007,8618,15485,15360,3271,35206,15494,15186,32860,13418,307,15189,34960,13420,3985,15189,37008,13420,6033,15189,38178,13420,7233,15189,39056,13420,8081,15189,39713,13420,8681,15189,40226,13420,9281,15189,40701,13420,9675,15189,41104,13420,10129,15189,41414,13420,10442,15189,41761,13420,10729,15189,42064,13420,11048,15189,42274,13420,11330,15189,42502,13420,11519,15189,42748,13420,11724,15190,43010,13420,11944,15190,43152,13420,12180,15190,43302,13420,12359,15190,43459,13420,12492,15191,43615,13420,12632,15191,43756,13420,12778,15192,43919,13420,12932,15193,44063,13420,13092,15193,44158,13419,13259,15194,44261,13420,13371,15195,44369,13420,13458,15197,44471,13420,13547,15198,44564,13419,13645,15200,44659,13417,13747,15202,44745,13415,13850,15205,44827,13412,13955,15208,44914,13409,14063,15211,44997,13405,14171,15214,45068,13401,14280,15219,45109,13396,14363,15224,45138,13387,14420,15229,45162,13378,14478,15237,45184,13366,14537,15244,45205,13353,14595,15253,45220,13337,14652,15259,45225,13316,14711,15268,45224,13275,14769,15277,45219,13224,14826,15284,45211,13165,14882,15291,45189,13099,14938,15298,45164,13027,14992,15305,45136,12951,15045,15309,45096,12868,15096,15314,45051,12781,15145,15319,44959,12690,15192,15321,44847,12597,15238,15323,44734,12500,15282,15325,44610,12402,15322,15326,44478,12301,15361,15329,44344,12111,15379,15331,44200,11901,15396,15334,44055,11692,15412,15337,43780,11480,15427,15340,43481,11268,15441,15345,43177,10848,15453,15350,42741,10429,15465,15354,42137,9790,15476,15357,41086,8735,15486,15360,3134,34582,15494,15163,32867,13496,304,15162,35039,13496,3957,15162,37087,13496,6005,15162,38267,13496,7218,15162,39135,13496,8053,15162,39836,13496,8660,15162,40315,13496,9266,15162,40821,13496,9654,15162,41183,13496,10102,15162,41514,13496,10424,15162,41884,13496,10708,15162,42138,13496,11022,15163,42362,13496,11314,15163,42606,13496,11501,15163,42869,13496,11703,15163,43079,13496,11920,15163,43230,13497,12152,15164,43390,13497,12344,15164,43558,13497,12475,15165,43718,13497,12612,15165,43877,13497,12757,15166,44043,13496,12909,15167,44137,13496,13067,15168,44238,13496,13233,15169,44344,13496,13357,15170,44453,13496,13443,15171,44565,13496,13531,15173,44670,13495,13627,15175,44770,13494,13727,15178,44859,13492,13830,15181,44951,13489,13935,15184,45043,13486,14041,15188,45092,13482,14149,15192,45137,13477,14258,15198,45179,13472,14352,15205,45215,13465,14408,15212,45240,13454,14467,15219,45262,13441,14525,15228,45283,13427,14583,15238,45300,13410,14641,15249,45309,13390,14700,15256,45307,13364,14758,15267,45300,13336,14815,15276,45290,13300,14872,15284,45271,13228,14927,15290,45241,13150,14981,15297,45211,13069,15035,15304,45174,12983,15088,15309,45125,12887,15138,15315,45075,12790,15186,15318,44982,12689,15232,15320,44856,12586,15277,15323,44727,12480,15319,15324,44585,12374,15358,15326,44439,12244,15377,15329,44291,12020,15395,15331,44129,11796,15412,15335,43920,11569,15427,15339,43586,11342,15441,15343,43265,10971,15453,15348,42866,10518,15465,15353,42212,9905,15476,15357,41177,8855,15486,15359,3919,35210,15495,15131,32873,13568,298,15134,35115,13570,3928,15134,37163,13570,5976,15134,38352,13570,7201,15134,39211,13570,8024,15134,39945,13570,8637,15134,40400,13570,9249,15134,40938,13570,9631,15134,41259,13570,10072,15134,41610,13570,10406,15134,41993,13570,10685,15134,42210,13570,10994,15134,42448,13570,11298,15134,42706,13570,11482,15135,42985,13570,11681,15135,43146,13570,11895,15135,43306,13571,12123,15136,43476,13571,12327,15136,43653,13571,12456,15137,43817,13571,12592,15137,43993,13571,12734,15138,44108,13571,12884,15139,44208,13571,13041,15140,44315,13571,13204,15141,44425,13571,13342,15143,44534,13570,13427,15144,44655,13571,13514,15146,44772,13570,13608,15149,44877,13569,13706,15152,44973,13567,13808,15155,45064,13564,13912,15159,45111,13561,14018,15164,45156,13557,14126,15169,45203,13552,14234,15176,45246,13547,14340,15184,45288,13540,14395,15194,45315,13529,14454,15202,45339,13516,14512,15214,45359,13501,14571,15225,45377,13483,14629,15236,45388,13461,14687,15246,45386,13435,14746,15256,45379,13405,14803,15266,45366,13372,14860,15275,45350,13336,14916,15282,45320,13277,14972,15292,45284,13190,15026,15297,45246,13094,15078,15303,45196,12993,15130,15310,45141,12890,15179,15314,45083,12783,15226,15318,44979,12670,15271,15320,44837,12559,15315,15322,44696,12446,15355,15323,44532,12329,15376,15325,44375,12136,15394,15329,44207,11900,15411,15332,44037,11658,15426,15336,43709,11420,15440,15341,43346,11087,15454,15346,43013,10614,15466,15352,42294,10022,15476,15356,41278,8979,15487,15359,3835,35416,15496,15096,32878,13636,293,15104,35189,13642,3897,15105,37237,13642,5946,15104,38435,13641,7184,15104,39285,13641,7993,15104,40003,13641,8613,15104,40483,13641,9232,15104,41005,13641,9608,15104,41333,13641,10041,15104,41704,13641,10386,15104,42051,13641,10661,15104,42280,13642,10965,15104,42531,13642,11281,15104,42804,13642,11462,15105,43053,13642,11657,15105,43211,13642,11867,15105,43379,13642,12092,15106,43558,13642,12310,15106,43744,13643,12437,15107,43916,13642,12570,15108,44069,13643,12711,15109,44170,13643,12858,15110,44277,13643,13013,15111,44389,13643,13174,15112,44503,13642,13326,15114,44614,13642,13410,15116,44741,13643,13497,15118,44870,13643,13587,15121,44979,13641,13685,15124,45069,13639,13785,15128,45122,13637,13888,15133,45170,13634,13993,15138,45219,13630,14100,15145,45266,13625,14209,15154,45312,13620,14319,15165,45356,13614,14383,15175,45389,13603,14440,15187,45414,13590,14499,15198,45434,13574,14558,15211,45450,13556,14616,15222,45464,13534,14674,15234,45465,13506,14732,15244,45456,13474,14790,15255,45442,13439,14848,15265,45423,13400,14904,15274,45396,13357,14960,15282,45357,13307,15015,15291,45315,13209,15068,15297,45267,13102,15120,15303,45208,12990,15171,15310,45144,12874,15219,15314,45080,12757,15265,15317,44946,12637,15309,15320,44795,12515,15351,15321,44632,12393,15375,15323,44455,12250,15393,15325,44287,12001,15410,15330,44098,11743,15426,15334,43811,11493,15440,15339,43434,11205,15454,15345,43070,10698,15466,15351,42398,10144,15477,15356,41346,9087,15487,15360,3091,35012,15497,15072,32884,13710,288,15072,35260,13710,3865,15072,37308,13710,5912,15072,38515,13710,7164,15072,39356,13710,7960,15072,40058,13710,8587,15072,40563,13710,9212,15072,41060,13710,9583,15072,41404,13710,10009,15072,41793,13710,10365,15072,42106,13710,10635,15072,42347,13710,10934,15073,42611,13710,11261,15073,42897,13711,11440,15073,43107,13711,11632,15073,43273,13711,11839,15074,43450,13711,12060,15074,43638,13711,12291,15075,43830,13712,12416,15075,44013,13712,12547,15076,44124,13712,12686,15077,44231,13712,12831,15078,44343,13712,12984,15080,44460,13712,13142,15081,44577,13712,13306,15083,44694,13712,13393,15085,44825,13712,13478,15088,44961,13713,13566,15091,45065,13711,13661,15095,45122,13710,13761,15099,45177,13707,13863,15105,45228,13704,13968,15112,45279,13701,14074,15121,45328,13696,14182,15131,45376,13691,14292,15145,45420,13686,14370,15156,45460,13677,14426,15169,45486,13663,14485,15181,45507,13646,14543,15195,45523,13627,14602,15208,45535,13604,14660,15220,45540,13576,14718,15232,45531,13543,14776,15245,45517,13506,14836,15254,45495,13465,14891,15264,45468,13419,14947,15272,45427,13368,15002,15283,45384,13316,15058,15290,45331,13205,15110,15296,45274,13086,15161,15303,45205,12966,15212,15310,45136,12840,15259,15314,45059,12712,15304,15316,44891,12583,15346,15320,44727,12456,15373,15320,44540,12327,15392,15322,44356,12099,15409,15327,44171,11834,15425,15331,43910,11564,15440,15337,43533,11296,15454,15343,43128,10782,15466,15350,42483,10252,15478,15356,41413,9198,15488,15360,3472,35434,15498,15043,32890,13780,283,15039,35328,13776,3830,15039,37376,13776,5878,15039,38592,13776,7125,15039,39424,13776,7926,15039,40112,13776,8560,15039,40640,13776,9173,15039,41112,13776,9556,15039,41472,13776,9974,15039,41879,13776,10344,15039,42159,13776,10609,15039,42411,13776,10901,15039,42687,13776,11222,15039,42987,13777,11417,15040,43159,13777,11606,15040,43332,13777,11809,15041,43517,13777,12026,15041,43713,13777,12257,15042,43911,13778,12394,15043,44068,13778,12523,15043,44176,13778,12659,15044,44288,13778,12802,15046,44407,13778,12952,15047,44528,13778,13109,15049,44647,13778,13270,15051,44771,13778,13374,15053,44905,13779,13458,15056,45045,13779,13545,15061,45113,13779,13638,15065,45173,13778,13736,15070,45230,13776,13837,15078,45285,13774,13941,15085,45338,13770,14047,15097,45388,13767,14155,15108,45438,13762,14265,15121,45483,13756,14355,15136,45526,13748,14412,15149,45556,13735,14470,15163,45577,13717,14529,15177,45594,13697,14588,15192,45605,13674,14646,15205,45611,13646,14704,15218,45606,13611,14763,15231,45588,13572,14821,15244,45565,13529,14878,15254,45538,13481,14935,15262,45497,13426,14989,15274,45450,13372,15045,15283,45395,13312,15099,15291,45338,13188,15152,15296,45266,13056,15202,15304,45191,12924,15252,15309,45113,12790,15298,15314,44994,12651,15342,15316,44813,12517,15371,15318,44629,12382,15390,15320,44426,12195,15408,15324,44230,11918,15424,15329,44021,11636,15440,15334,43608,11351,15454,15341,43204,10877,15466,15349,42561,10308,15478,15355,41527,9269,15489,15360,3380,35213,15499,15002,32894,13838,276,15004,35393,13840,3794,15004,37441,13839,5842,15004,38665,13839,7084,15004,39489,13839,7890,15004,40162,13839,8532,15004,40713,13839,9132,15004,41161,13839,9529,15004,41536,13839,9938,15004,41962,13839,10321,15004,42210,13839,10580,15004,42473,13839,10867,15004,42760,13839,11182,15005,43040,13840,11394,15005,43208,13840,11578,15005,43389,13840,11777,15006,43582,13840,11990,15007,43786,13841,12216,15007,43986,13841,12372,15008,44114,13841,12498,15009,44226,13841,12632,15010,44344,13842,12773,15012,44467,13842,12920,15013,44592,13842,13073,15015,44714,13842,13232,15018,44844,13842,13354,15020,44983,13843,13438,15024,45089,13844,13523,15029,45158,13844,13613,15034,45221,13843,13710,15041,45281,13842,13810,15049,45339,13840,13913,15060,45394,13838,14019,15071,45446,13835,14126,15084,45496,13831,14236,15098,45543,13825,14341,15114,45587,13818,14397,15128,45623,13806,14454,15144,45646,13789,14513,15159,45663,13768,14573,15175,45673,13743,14631,15190,45678,13714,14690,15204,45675,13678,14748,15217,45660,13637,14807,15231,45632,13592,14865,15243,45604,13542,14922,15254,45565,13486,14978,15264,45516,13427,15033,15274,45458,13365,15089,15283,45396,13285,15142,15290,45327,13147,15194,15298,45246,13005,15244,15305,45163,12863,15291,15310,45077,12722,15337,15313,44901,12577,15369,15315,44706,12434,15389,15318,44504,12290,15407,15321,44290,12003,15424,15326,44082,11707,15439,15332,43689,11409,15454,15340,43261,10960,15467,15348,42651,10369,15479,15354,41588,9327,15490,15359,3203,35038,15500,14972,32900,13903,271,14968,35455,13899,3757,14967,37502,13899,5804,14968,38734,13899,7042,14968,39550,13899,7853,14968,40211,13899,8503,14967,40782,13899,9090,14967,41209,13899,9500,14968,41598,13899,9901,14968,42012,13899,10297,14968,42258,13899,10551,14968,42531,13899,10832,14968,42829,13899,11140,14968,43080,13899,11369,14969,43255,13900,11550,14969,43443,13900,11744,14970,43643,13900,11952,14970,43854,13901,12174,14971,44045,13901,12348,14972,44156,13901,12472,14973,44273,13902,12603,14974,44396,13902,12741,14976,44524,13902,12886,14978,44653,13903,13037,14980,44779,13903,13193,14983,44915,13903,13333,14985,45056,13904,13416,14990,45126,13905,13500,14995,45200,13906,13587,15002,45266,13906,13682,15011,45329,13907,13782,15019,45390,13905,13884,15031,45446,13904,13989,15044,45502,13901,14096,15058,45553,13898,14206,15072,45602,13892,14316,15089,45647,13885,14382,15105,45685,13874,14439,15119,45711,13855,14497,15136,45728,13834,14557,15156,45739,13810,14617,15171,45744,13779,14675,15187,45741,13744,14734,15203,45730,13702,14793,15219,45701,13656,14851,15232,45669,13603,14909,15243,45629,13543,14966,15255,45581,13482,15022,15266,45519,13417,15077,15276,45454,13347,15131,15283,45382,13236,15183,15291,45302,13088,15235,15300,45213,12939,15285,15305,45123,12787,15331,15310,44992,12638,15367,15312,44783,12486,15387,15315,44575,12339,15406,15319,44352,12083,15423,15323,44128,11777,15439,15330,43784,11467,15454,15338,43320,11046,15467,15346,42742,10423,15479,15354,41675,9383,15490,15360,3859,35459,15501,14921,32904,13947,264,14930,35513,13956,3718,14930,37561,13956,5765,14930,38800,13955,6998,14930,39609,13955,7813,14930,40256,13955,8472,14930,40848,13955,9046,14930,41253,13955,9470,14930,41657,13955,9862,14930,42049,13955,10273,14930,42304,13956,10521,14930,42586,13956,10795,14930,42895,13956,11096,14930,43119,13956,11343,14931,43300,13956,11520,14931,43494,13957,11710,14932,43701,13957,11914,14933,43917,13957,12130,14933,44080,13958,12323,14934,44196,13958,12445,14935,44318,13959,12574,14937,44446,13959,12709,14939,44578,13960,12851,14941,44709,13960,12998,14943,44841,13961,13152,14946,44982,13961,13311,14950,45090,13962,13393,14955,45162,13963,13477,14961,45238,13965,13562,14969,45309,13967,13654,14978,45375,13968,13752,14989,45438,13968,13854,15002,45497,13968,13958,15015,45554,13965,14065,15029,45607,13962,14174,15044,45656,13955,14284,15062,45703,13949,14366,15080,45743,13939,14422,15097,45774,13923,14480,15115,45792,13901,14540,15134,45803,13875,14600,15152,45807,13843,14660,15168,45804,13806,14719,15185,45793,13763,14778,15204,45768,13716,14838,15220,45731,13662,14895,15233,45690,13601,14953,15245,45641,13536,15009,15256,45580,13467,15065,15268,45510,13396,15120,15276,45436,13318,15174,15284,45356,13169,15226,15293,45264,13010,15277,15302,45167,12855,15325,15307,45069,12695,15365,15310,44862,12538,15386,15311,44640,12383,15405,15316,44418,12166,15422,15322,44178,11845,15439,15327,43859,11521,15454,15336,43389,11129,15468,15345,42811,10478,15480,15353,41773,9438,15491,15359,3597,35010,15502,14904,32909,14024,259,14889,35567,14007,3677,14890,37616,14008,5725,14890,38862,14009,6953,14890,39664,14009,7773,14890,40299,14009,8441,14890,40910,14009,9001,14890,41295,14009,9439,14890,41711,14009,9821,14891,42083,14009,10247,14891,42347,14009,10489,14891,42638,14009,10757,14891,42956,14009,11050,14891,43155,14009,11316,14892,43341,14010,11489,14892,43541,14010,11675,14893,43755,14010,11873,14894,43976,14011,12085,14894,44114,14011,12298,14895,44234,14011,12417,14897,44360,14012,12543,14898,44492,14013,12675,14900,44628,14014,12814,14902,44760,14014,12959,14905,44900,14015,13110,14908,45044,14015,13266,14912,45122,14016,13369,14918,45196,14019,13452,14925,45274,14021,13536,14934,45349,14026,13625,14944,45417,14027,13722,14958,45483,14030,13823,14969,45545,14028,13926,14982,45602,14025,14032,14998,45658,14022,14140,15017,45708,14019,14251,15035,45755,14013,14349,15053,45797,14002,14406,15072,45832,13986,14463,15092,45853,13965,14523,15111,45864,13938,14583,15131,45867,13906,14644,15151,45864,13867,14703,15169,45853,13825,14763,15187,45832,13775,14822,15204,45795,13718,14882,15220,45748,13656,14940,15234,45700,13590,14997,15247,45640,13519,15054,15259,45567,13443,15109,15270,45489,13363,15164,15278,45405,13250,15218,15288,45315,13088,15269,15294,45212,12918,15318,15303,45107,12755,15362,15308,44946,12590,15384,15309,44707,12428,15404,15312,44472,12246,15422,15318,44234,11915,15438,15325,43937,11575,15454,15334,43450,11213,15468,15344,42894,10532,15481,15353,41822,9490,15492,15360,3395,35050,15503,14864,32913,14074,253,14850,35619,14058,3635,14850,37667,14058,5683,14850,38915,14058,6906,14850,39715,14058,7731,14850,40339,14058,8408,14850,40963,14058,8954,14850,41334,14058,9407,14850,41763,14058,9779,14850,42116,14058,10201,14850,42387,14058,10456,14850,42686,14058,10717,14850,43010,14059,11003,14851,43188,14059,11289,14851,43380,14059,11457,14852,43586,14060,11638,14852,43805,14060,11832,14853,44028,14060,12038,14854,44145,14061,12257,14855,44269,14061,12388,14856,44400,14062,12511,14858,44536,14063,12640,14860,44674,14064,12776,14863,44810,14065,12917,14866,44955,14066,13066,14869,45079,14066,13220,14874,45152,14068,13345,14880,45229,14070,13426,14888,45307,14074,13510,14899,45385,14081,13596,14909,45457,14083,13690,14921,45524,14084,13789,14935,45589,14085,13892,14951,45649,14085,13998,14967,45706,14082,14106,14986,45758,14079,14216,15007,45806,14074,14330,15028,45849,14064,14389,15048,45885,14049,14446,15069,45910,14029,14505,15091,45924,14002,14567,15112,45925,13969,14627,15132,45923,13928,14688,15151,45910,13883,14748,15171,45890,13832,14808,15189,45856,13776,14867,15206,45808,13711,14927,15222,45754,13639,14985,15237,45694,13567,15042,15249,45624,13489,15098,15263,45540,13408,15154,15272,45454,13321,15209,15281,45360,13156,15261,15289,45259,12982,15312,15297,45148,12810,15360,15306,45015,12640,15382,15306,44780,12473,15402,15310,44527,12304,15421,15315,44283,11981,15438,15323,44019,11631,15454,15332,43503,11277,15469,15342,42987,10591,15481,15352,41914,9543,15493,15360,3903,35733,15504,14801,32916,14096,244,14808,35667,14104,3592,14808,37714,14104,5640,14808,38942,14104,6857,14808,39762,14104,7688,14808,40376,14104,8374,14808,40990,14104,8905,14808,41371,14104,9374,14808,41810,14104,9736,14808,42145,14104,10147,14808,42423,14104,10423,14809,42730,14104,10677,14809,43037,14105,10955,14809,43219,14105,11258,14809,43416,14105,11424,14810,43627,14106,11601,14811,43851,14106,11789,14811,44054,14107,11990,14812,44174,14107,12203,14814,44302,14108,12359,14815,44436,14109,12478,14817,44575,14110,12605,14819,44716,14111,12737,14822,44856,14112,12876,14825,45006,14113,13021,14829,45106,14114,13172,14834,45180,14117,13320,14841,45258,14119,13400,14851,45337,14125,13483,14860,45417,14130,13567,14871,45493,14134,13658,14885,45563,14138,13756,14902,45630,14142,13858,14917,45692,14141,13963,14937,45751,14141,14071,14956,45804,14138,14181,14978,45854,14134,14294,15001,45897,14125,14372,15023,45936,14111,14430,15046,45963,14091,14488,15069,45980,14064,14549,15091,45982,14030,14610,15113,45978,13989,14672,15134,45966,13943,14733,15154,45945,13889,14793,15173,45914,13829,14853,15191,45865,13764,14913,15209,45810,13691,14973,15226,45746,13616,15031,15240,45676,13535,15087,15253,45593,13449,15144,15266,45500,13361,15199,15274,45405,13228,15253,15284,45302,13050,15305,15292,45190,12868,15356,15300,45071,12690,15380,15305,44847,12517,15401,15307,44588,12343,15420,15312,44326,12041,15438,15320,44070,11684,15454,15330,43563,11318,15469,15341,43029,10642,15482,15352,41996,9599,15494,15360,3610,35472,15506,14763,32920,14143,238,14768,35712,14150,3549,14765,37757,14146,5595,14765,38967,14146,6807,14765,39806,14146,7644,14765,40410,14146,8340,14765,41014,14146,8855,14765,41404,14146,9340,14765,41853,14146,9692,14765,42173,14146,10091,14766,42457,14147,10388,14766,42771,14147,10635,14766,43061,14147,10905,14766,43248,14147,11199,14767,43449,14147,11391,14767,43665,14148,11562,14768,43893,14148,11745,14769,44077,14149,11940,14770,44201,14150,12148,14771,44332,14151,12328,14773,44469,14152,12445,14775,44612,14153,12568,14777,44753,14154,12697,14780,44900,14155,12832,14783,45053,14157,12974,14788,45130,14159,13122,14794,45206,14162,13275,14801,45285,14165,13373,14812,45365,14173,13455,14820,45446,14175,13538,14834,45526,14185,13626,14848,45599,14188,13722,14865,45668,14193,13823,14884,45732,14196,13927,14904,45793,14196,14034,14927,45848,14196,14146,14950,45900,14192,14259,14973,45943,14182,14354,14997,45982,14169,14412,15022,46012,14151,14471,15045,46032,14123,14530,15069,46036,14089,14593,15094,46033,14048,14655,15116,46018,14e3,14716,15136,45997,13944,14778,15156,45966,13882,14838,15177,45921,13816,14899,15196,45863,13742,14959,15213,45798,13662,15020,15231,45723,13579,15076,15242,45643,13490,15132,15257,45548,13400,15189,15268,45446,13302,15244,15277,45342,13112,15298,15287,45231,12924,15349,15294,45107,12737,15379,15300,44903,12558,15400,15305,44651,12380,15420,15310,44373,12104,15438,15318,44104,11736,15455,15327,43625,11359,15469,15340,43073,10696,15483,15351,42018,9644,15496,15360,2987,34591,15507,14712,32923,14172,230,14721,35749,14184,3502,14721,37797,14185,5550,14721,38989,14185,6756,14721,39845,14185,7598,14721,40441,14185,8304,14721,41037,14185,8804,14721,41434,14185,9306,14721,41893,14185,9647,14721,42198,14185,10034,14722,42488,14185,10353,14722,42809,14185,10592,14722,43083,14185,10854,14722,43274,14185,11140,14723,43479,14186,11356,14723,43699,14186,11522,14724,43930,14187,11700,14725,44098,14188,11890,14726,44225,14188,12092,14727,44359,14189,12297,14729,44499,14190,12410,14731,44644,14192,12530,14734,44788,14193,12656,14737,44938,14195,12788,14740,45075,14196,12927,14746,45151,14199,13071,14752,45231,14203,13222,14761,45310,14209,13345,14769,45391,14212,13425,14781,45472,14220,13508,14794,45555,14229,13594,14811,45631,14237,13687,14829,45703,14243,13787,14850,45769,14249,13891,14872,45832,14250,13998,14892,45889,14247,14108,14917,45940,14244,14221,14943,45986,14237,14336,14968,46025,14223,14394,14993,46057,14204,14453,15020,46080,14179,14513,15046,46084,14145,14575,15073,46082,14104,14638,15097,46070,14056,14700,15120,46046,13999,14762,15140,46015,13934,14823,15161,45974,13866,14884,15183,45915,13790,14946,15201,45848,13706,15007,15219,45771,13621,15065,15234,45687,13531,15123,15246,45596,13438,15179,15261,45490,13341,15236,15273,45380,13176,15291,15281,45267,12980,15344,15291,45144,12787,15376,15297,44967,12598,15399,15302,44698,12415,15419,15307,44426,12171,15438,15316,44139,11786,15455,15325,43676,11396,15470,15338,43116,10751,15484,15350,42059,9698,15497,15359,3612,35768,15509,14668,32925,14207,222,14677,35785,14219,3456,14676,37833,14219,5504,14676,39009,14219,6704,14676,39881,14219,7552,14676,40469,14219,8268,14676,41056,14219,8752,14676,41461,14219,9270,14676,41928,14219,9600,14676,42220,14219,9975,14677,42516,14219,10317,14677,42842,14219,10548,14677,43103,14219,10802,14677,43297,14220,11079,14678,43506,14220,11321,14678,43729,14220,11482,14679,43962,14221,11654,14680,44117,14222,11838,14682,44246,14223,12035,14683,44383,14224,12243,14685,44526,14225,12375,14687,44672,14227,12492,14690,44819,14229,12614,14693,44973,14230,12743,14697,45093,14233,12878,14703,45171,14236,13020,14710,45252,14241,13167,14718,45332,14246,13316,14727,45414,14251,13395,14740,45495,14260,13477,14755,45579,14271,13562,14773,45660,14282,13651,14793,45734,14290,13750,14812,45803,14294,13853,14836,45866,14298,13960,14858,45925,14296,14069,14883,45977,14293,14182,14911,46026,14287,14298,14937,46064,14273,14375,14965,46089,14255,14435,14992,46101,14229,14495,15019,46107,14196,14556,15049,46106,14158,14620,15074,46099,14106,14684,15101,46087,14052,14747,15125,46062,13987,14810,15147,46019,13915,14870,15168,45966,13838,14932,15189,45896,13754,14994,15206,45816,13663,15054,15225,45732,13573,15112,15240,45637,13474,15171,15252,45535,13374,15227,15265,45419,13236,15283,15278,45301,13034,15337,15286,45180,12837,15375,15294,45029,12639,15398,15298,44753,12450,15419,15304,44467,12230,15437,15313,44184,11837,15455,15324,43734,11436,15471,15337,43149,10799,15485,15350,42115,9760,15498,15360,3594,35566,15510,14645,32929,14270,216,14631,35816,14249,3409,14630,37864,14249,5457,14630,39026,14249,6651,14630,39912,14249,7505,14630,40493,14249,8231,14630,41074,14249,8699,14630,41485,14249,9234,14630,41959,14249,9553,14631,42240,14249,9915,14631,42540,14249,10280,14631,42871,14249,10504,14631,43120,14249,10749,14631,43317,14250,11016,14632,43529,14250,11285,14632,43755,14251,11440,14633,43989,14252,11607,14635,44134,14253,11786,14636,44266,14254,11976,14637,44404,14255,12178,14639,44549,14256,12340,14642,44696,14258,12452,14644,44847,14260,12572,14648,45004,14262,12697,14653,45109,14265,12829,14659,45188,14269,12967,14666,45270,14274,13112,14674,45351,14279,13262,14685,45434,14286,13365,14699,45517,14297,13446,14716,45602,14310,13530,14734,45684,14323,13617,14753,45761,14331,13713,14773,45831,14336,13814,14798,45898,14339,13921,14824,45959,14340,14030,14852,46012,14339,14144,14880,46062,14336,14259,14908,46091,14324,14356,14938,46107,14306,14416,14967,46120,14282,14477,14994,46127,14247,14538,15024,46129,14208,14601,15052,46122,14157,14666,15081,46110,14100,14731,15107,46093,14035,14793,15131,46063,13963,14856,15154,46010,13884,14919,15174,45944,13797,14980,15196,45862,13707,15042,15214,45773,13609,15102,15231,45677,13511,15161,15245,45575,13408,15219,15256,45460,13294,15275,15269,45334,13086,15331,15281,45208,12882,15372,15290,45075,12681,15396,15295,44806,12484,15418,15300,44510,12288,15437,15309,44219,11887,15455,15321,43796,11474,15472,15335,43186,10850,15486,15349,42142,9804,15500,15360,2952,35371,15512,14569,32929,14251,207,14584,35841,14276,3361,14584,37889,14276,5409,14584,39041,14275,6596,14584,39937,14275,7456,14584,40513,14275,8193,14584,41089,14275,8645,14584,41505,14275,9178,14584,41984,14275,9505,14584,42256,14275,9854,14584,42560,14275,10242,14584,42896,14275,10458,14584,43135,14275,10695,14585,43334,14276,10953,14585,43549,14276,11232,14586,43778,14277,11398,14587,44013,14278,11560,14588,44148,14279,11733,14590,44282,14280,11916,14591,44423,14282,12112,14593,44568,14283,12303,14596,44716,14285,12413,14599,44871,14287,12528,14602,45030,14290,12650,14607,45122,14294,12779,14614,45203,14298,12913,14621,45286,14303,13055,14630,45368,14309,13202,14642,45451,14319,13334,14657,45536,14331,13414,14676,45621,14341,13497,14693,45704,14347,13583,14712,45785,14351,13674,14736,45857,14356,13775,14763,45926,14361,13881,14789,45989,14362,13990,14817,46044,14361,14103,14848,46087,14359,14220,14878,46108,14354,14337,14909,46125,14344,14398,14939,46138,14329,14459,14971,46146,14299,14520,15001,46149,14258,14583,15031,46144,14207,14648,15059,46132,14147,14714,15088,46114,14081,14778,15114,46093,14006,14842,15138,46051,13925,14905,15161,45987,13839,14967,15183,45906,13745,15029,15202,45815,13646,15091,15223,45715,13546,15152,15236,45609,13440,15210,15251,45497,13334,15268,15262,45372,13140,15325,15276,45237,12928,15369,15285,45102,12721,15395,15294,44861,12516,15417,15298,44557,12318,15437,15307,44246,11933,15456,15319,43858,11512,15473,15333,43222,10901,15487,15348,42181,9858,15501,15359,4210,36e3,15514,14525,32932,14278,200,14537,35853,14298,3312,14536,37900,14296,5359,14536,39053,14296,6541,14536,39948,14296,7407,14536,40531,14296,8118,14536,41101,14296,8589,14536,41522,14296,9103,14536,41995,14296,9456,14536,42270,14296,9792,14536,42577,14296,10168,14537,42916,14296,10412,14537,43147,14297,10640,14537,43348,14297,10889,14538,43565,14298,11158,14539,43796,14298,11356,14540,44032,14300,11512,14541,44160,14301,11678,14542,44296,14302,11856,14544,44438,14304,12045,14546,44584,14306,12245,14549,44734,14308,12372,14552,44890,14310,12484,14556,45050,14313,12603,14562,45134,14319,12728,14568,45216,14322,12859,14576,45299,14329,12997,14586,45382,14336,13141,14599,45466,14342,13293,14616,45552,14349,13382,14632,45636,14355,13463,14650,45720,14362,13548,14673,45805,14370,13638,14697,45879,14375,13735,14725,45951,14380,13841,14754,46014,14383,13950,14785,46073,14384,14063,14816,46102,14382,14180,14849,46123,14377,14300,14881,46141,14369,14379,14912,46155,14355,14440,14944,46163,14339,14502,14976,46167,14303,14566,15008,46164,14255,14630,15040,46154,14196,14698,15067,46135,14124,14762,15096,46113,14050,14828,15124,46084,13969,14892,15146,46025,13879,14954,15169,45949,13783,15018,15191,45856,13685,15080,15212,45753,13581,15142,15230,45645,13472,15202,15244,45529,13361,15260,15257,45407,13191,15318,15269,45269,12971,15367,15280,45128,12759,15394,15289,44908,12549,15417,15295,44604,12347,15437,15305,44283,11979,15456,15317,43901,11546,15474,15332,43263,10953,15489,15347,42231,9916,15503,15360,4204,35423,15516,14488,32933,14313,192,14488,35860,14313,3261,14488,37909,14314,5310,14488,39063,14313,6485,14488,39956,14313,7357,14488,40544,14313,8040,14488,41111,14313,8533,14488,41535,14313,9027,14488,42004,14313,9406,14488,42281,14313,9729,14488,42591,14313,10090,14488,42933,14313,10365,14489,43157,14314,10584,14489,43360,14314,10823,14490,43578,14315,11082,14491,43809,14316,11313,14492,44040,14317,11463,14493,44170,14318,11623,14495,44306,14320,11795,14496,44450,14321,11977,14499,44596,14324,12170,14501,44748,14326,12331,14505,44906,14329,12440,14509,45060,14333,12555,14515,45142,14337,12676,14521,45225,14339,12804,14530,45309,14343,12938,14542,45394,14348,13080,14556,45479,14355,13230,14571,45564,14361,13348,14589,45649,14368,13429,14610,45734,14377,13514,14632,45819,14385,13602,14659,45898,14393,13696,14685,45971,14397,13800,14716,46037,14401,13909,14748,46088,14403,14022,14781,46115,14401,14140,14815,46138,14397,14260,14849,46156,14389,14359,14883,46170,14376,14422,14920,46179,14362,14485,14952,46183,14342,14548,14985,46182,14298,14613,15018,46172,14241,14679,15048,46154,14169,14746,15077,46132,14091,14812,15107,46104,14008,14878,15133,46061,13919,14943,15156,45984,13821,15006,15180,45897,13721,15069,15199,45791,13611,15131,15219,45678,13502,15191,15237,45560,13390,15253,15251,45437,13241,15312,15264,45303,13015,15365,15275,45155,12794,15392,15285,44952,12580,15416,15291,44643,12374,15437,15300,44327,12028,15457,15315,43947,11580,15474,15331,43293,11004,15490,15347,42262,9957,15505,15360,3184,34881,15518,14415,32934,14281,184,14439,35867,14325,3211,14439,37915,14325,5259,14440,39071,14326,6429,14439,39963,14325,7307,14439,40554,14325,7962,14439,41118,14325,8477,14439,41545,14325,8950,14439,42010,14325,9356,14439,42289,14325,9666,14440,42601,14325,10012,14440,42944,14326,10318,14440,43164,14326,10528,14441,43368,14327,10758,14441,43587,14327,11006,14442,43817,14329,11269,14443,44046,14330,11413,14445,44176,14332,11568,14446,44314,14333,11733,14448,44458,14335,11908,14451,44604,14336,12095,14453,44758,14338,12290,14457,44917,14339,12395,14462,45066,14342,12506,14467,45149,14344,12624,14474,45232,14347,12748,14484,45316,14352,12879,14497,45402,14358,13019,14510,45487,14364,13164,14526,45573,14371,13315,14547,45659,14381,13395,14569,45745,14390,13479,14594,45831,14400,13566,14618,45912,14407,13657,14648,45987,14414,13759,14677,46055,14417,13867,14711,46099,14420,13980,14745,46126,14419,14098,14782,46149,14416,14219,14816,46167,14407,14338,14855,46183,14398,14402,14890,46193,14381,14466,14924,46196,14360,14530,14963,46196,14338,14596,14995,46190,14281,14662,15030,46174,14215,14731,15060,46150,14134,14798,15090,46122,14048,14865,15118,46087,13955,14930,15142,46018,13857,14994,15165,45931,13751,15058,15188,45830,13642,15121,15211,45714,13532,15184,15228,45591,13418,15246,15246,45464,13291,15307,15259,45331,13058,15362,15272,45187,12833,15391,15283,44998,12611,15415,15288,44680,12399,15437,15298,44355,12072,15457,15312,44016,11621,15475,15329,43326,11046,15492,15346,42280,9996,15507,15360,3194,34577,15521,14387,32935,14328,176,14390,35871,14333,3160,14390,37919,14333,5208,14390,39075,14333,6372,14390,39967,14333,7256,14390,40560,14333,7882,14390,41123,14333,8420,14390,41551,14333,8872,14390,42014,14333,9305,14390,42294,14333,9601,14390,42607,14333,9933,14391,42952,14333,10270,14391,43168,14334,10471,14391,43373,14334,10691,14392,43593,14335,10929,14393,43822,14336,11187,14394,44050,14337,11364,14396,44180,14338,11512,14397,44318,14338,11670,14399,44462,14339,11839,14402,44609,14341,12019,14405,44764,14342,12209,14409,44923,14344,12350,14413,45070,14346,12457,14419,45152,14349,12571,14427,45237,14353,12692,14438,45321,14359,12820,14450,45408,14365,12956,14465,45493,14372,13099,14482,45580,14380,13250,14504,45666,14392,13361,14525,45753,14400,13443,14552,45837,14412,13530,14577,45921,14419,13620,14606,46e3,14427,13717,14640,46070,14433,13825,14675,46107,14436,13938,14711,46136,14436,14056,14748,46160,14433,14178,14784,46178,14425,14301,14823,46195,14415,14383,14861,46205,14399,14448,14899,46210,14380,14513,14935,46209,14355,14578,14974,46204,14321,14646,15007,46191,14252,14712,15042,46168,14174,14782,15071,46138,14085,14850,15102,46105,13990,14918,15129,46049,13891,14983,15153,45961,13786,15048,15177,45863,13674,15112,15200,45751,13561,15176,15218,45623,13442,15238,15237,45491,13323,15300,15253,45354,13100,15360,15268,45211,12868,15389,15279,45054,12644,15414,15286,44716,12423,15437,15295,44382,12114,15458,15309,44049,11654,15477,15327,43369,11099,15493,15345,42330,10055,15509,15359,4630,36406,15523,14338,32935,14330,168,14342,35873,14337,3110,14340,37920,14336,5157,14342,39077,14337,6315,14340,39968,14335,7205,14340,40563,14336,7803,14340,41124,14336,8362,14340,41553,14336,8794,14340,42016,14336,9254,14341,42296,14336,9537,14341,42609,14336,9853,14341,42954,14336,10204,14341,43170,14336,10414,14342,43375,14336,10624,14343,43594,14337,10852,14344,43823,14338,11098,14345,44051,14339,11313,14346,44182,14339,11455,14348,44320,14340,11607,14350,44463,14341,11769,14353,44611,14343,11942,14356,44766,14345,12126,14360,44923,14347,12304,14365,45071,14349,12408,14371,45153,14353,12518,14381,45238,14358,12636,14391,45323,14363,12760,14403,45410,14370,12893,14419,45495,14378,13033,14439,45584,14389,13183,14460,45670,14399,13325,14482,45757,14409,13408,14508,45841,14420,13493,14538,45927,14432,13584,14569,46007,14441,13679,14604,46081,14449,13784,14638,46114,14451,13896,14676,46143,14452,14014,14717,46169,14451,14137,14755,46189,14444,14262,14794,46205,14433,14363,14832,46216,14417,14429,14872,46221,14398,14495,14912,46221,14373,14562,14948,46216,14344,14629,14986,46204,14288,14696,15021,46184,14210,14765,15054,46156,14121,14836,15087,46121,14027,14904,15117,46079,13926,14971,15142,45991,13816,15038,15167,45890,13704,15103,15188,45782,13586,15168,15210,45657,13469,15230,15228,45520,13346,15294,15245,45378,13135,15356,15260,45230,12900,15387,15275,45078,12674,15414,15284,44765,12451,15438,15293,44413,12154,15459,15308,44065,11682,15478,15325,43398,11140,15495,15344,42391,10119,15511,15360,4341,35729,15525,14266,32937,14345,162,14244,35870,14332,3042,14245,37919,14333,5092,14247,39076,14335,6257,14245,39967,14334,7140,14245,40561,14334,7722,14245,41123,14334,8304,14246,41552,14334,8715,14246,42015,14334,9190,14246,42295,14334,9472,14246,42607,14334,9773,14247,42952,14335,10107,14248,43168,14335,10356,14249,43373,14336,10556,14250,43592,14336,10774,14253,43821,14337,11009,14255,44050,14338,11262,14258,44181,14339,11399,14261,44318,14340,11544,14266,44460,14341,11699,14271,44609,14343,11865,14279,44763,14345,12042,14287,44921,14347,12230,14297,45070,14350,12359,14312,45152,14354,12466,14329,45237,14359,12579,14343,45321,14365,12700,14358,45409,14374,12830,14375,45496,14384,12968,14393,45583,14393,13114,14415,45671,14405,13269,14441,45758,14417,13372,14469,45844,14430,13458,14498,45929,14441,13547,14531,46012,14452,13642,14563,46084,14458,13742,14601,46119,14463,13854,14640,46149,14466,13971,14679,46175,14463,14094,14723,46197,14460,14221,14764,46214,14450,14343,14806,46226,14435,14410,14845,46231,14414,14477,14885,46232,14390,14544,14926,46226,14361,14613,14965,46216,14320,14681,15001,46199,14244,14750,15036,46171,14156,14820,15068,46136,14059,14890,15103,46096,13958,14960,15129,46017,13845,15027,15154,45918,13731,15094,15179,45805,13612,15159,15202,45687,13493,15223,15221,45551,13369,15288,15238,45405,13181,15352,15255,45253,12936,15386,15268,45093,12701,15414,15278,44809,12477,15437,15289,44450,12201,15459,15305,44090,11717,15480,15324,43423,11181,15497,15344,42399,10151,15513,15359,2003,33117,15528,14122,32936,14301,153,14150,35869,14332,2944,14145,37916,14326,4989,14145,39071,14327,6198,14145,39964,14327,7037,14145,40555,14327,7642,14145,41119,14327,8246,14146,41546,14327,8636,14146,42011,14327,9086,14146,42290,14327,9406,14147,42602,14328,9693,14147,42945,14328,10010,14148,43164,14328,10299,14149,43368,14329,10489,14151,43584,14331,10696,14153,43814,14333,10920,14156,44046,14334,11161,14158,44177,14336,11342,14162,44313,14337,11481,14167,44454,14338,11629,14173,44603,14340,11788,14180,44756,14342,11957,14189,44914,14345,12138,14200,45065,14348,12309,14216,45148,14353,12412,14233,45232,14358,12522,14257,45318,14366,12640,14287,45405,14375,12767,14321,45492,14385,12901,14348,45579,14397,13045,14372,45670,14410,13199,14400,45757,14425,13336,14429,45844,14438,13422,14457,45929,14448,13511,14491,46011,14459,13605,14524,46084,14467,13703,14562,46121,14474,13811,14603,46154,14477,13929,14646,46181,14478,14052,14689,46204,14472,14180,14731,46221,14462,14310,14777,46235,14450,14391,14819,46240,14430,14459,14859,46241,14405,14527,14900,46236,14375,14596,14941,46225,14341,14666,14981,46208,14273,14735,15015,46184,14186,14805,15051,46151,14091,14876,15087,46111,13988,14948,15116,46045,13877,15015,15143,45941,13758,15084,15169,45830,13639,15151,15195,45707,13518,15216,15214,45579,13391,15282,15233,45433,13216,15348,15250,45277,12969,15385,15263,45112,12727,15414,15275,44830,12498,15438,15286,44487,12244,15460,15302,44122,11752,15481,15322,43453,11228,15499,15342,42414,10181,15516,15359,3698,34631,15531,13913,32931,14162,141,14045,35862,14315,2838,14046,37910,14316,4886,14045,39064,14315,6136,14045,39958,14315,6934,14045,40546,14315,7561,14045,41112,14315,8185,14046,41537,14315,8557,14046,42005,14315,8983,14046,42282,14315,9341,14046,42592,14316,9612,14047,42934,14316,9912,14048,43157,14317,10241,14049,43360,14318,10421,14051,43573,14319,10618,14053,43802,14321,10831,14056,44039,14323,11060,14059,44170,14325,11285,14063,44305,14327,11417,14068,44445,14331,11559,14074,44594,14335,11711,14081,44744,14337,11873,14090,44902,14340,12046,14103,45059,14344,12233,14118,45141,14349,12359,14138,45225,14356,12466,14164,45311,14365,12581,14193,45398,14374,12704,14229,45486,14385,12836,14273,45574,14399,12977,14325,45665,14414,13130,14355,45751,14427,13289,14385,45838,14441,13385,14416,45925,14453,13474,14451,46009,14466,13568,14487,46083,14477,13666,14527,46122,14485,13771,14568,46156,14489,13886,14611,46184,14489,14010,14654,46208,14484,14137,14701,46227,14477,14270,14745,46241,14462,14371,14792,46249,14445,14441,14835,46249,14420,14510,14876,46244,14390,14580,14918,46234,14355,14651,14959,46218,14301,14722,14998,46194,14215,14792,15034,46164,14119,14862,15068,46125,14013,14935,15103,46074,13902,15006,15132,45969,13784,15075,15160,45852,13664,15143,15184,45730,13538,15210,15208,45597,13412,15277,15227,45458,13257,15342,15244,45303,13004,15384,15261,45133,12754,15413,15272,44859,12517,15439,15283,44506,12274,15462,15299,44145,11782,15482,15320,43511,11271,15501,15341,42447,10231,15518,15359,4398,35883,15534,13843,32928,14174,132,13947,35854,14300,2735,13946,37901,14298,4782,13946,39055,14298,6020,13945,39949,14298,6830,13945,40532,14298,7480,13945,41102,14298,8069,13946,41524,14298,8478,13946,41996,14298,8880,13946,42271,14299,9276,13947,42578,14299,9532,13947,42917,14299,9815,13948,43148,14300,10127,13949,43348,14301,10354,13952,43559,14303,10540,13954,43787,14305,10742,13956,44030,14307,10959,13959,44159,14309,11193,13963,44293,14311,11354,13969,44433,14315,11489,13974,44580,14319,11634,13982,44729,14324,11789,13992,44886,14331,11955,14005,45046,14338,12134,14021,45132,14343,12307,14042,45216,14351,12410,14069,45301,14360,12521,14101,45388,14371,12641,14141,45476,14385,12771,14186,45566,14399,12910,14235,45656,14414,13059,14289,45743,14428,13217,14344,45830,14445,13349,14378,45919,14460,13438,14414,46003,14474,13532,14452,46082,14486,13631,14492,46120,14495,13735,14534,46156,14499,13845,14577,46186,14500,13967,14623,46211,14497,14096,14668,46231,14488,14229,14713,46245,14473,14351,14761,46254,14456,14421,14808,46256,14433,14492,14854,46252,14404,14564,14896,46241,14369,14635,14939,46226,14327,14709,14979,46203,14241,14779,15018,46173,14145,14851,15051,46137,14040,14921,15087,46091,13927,14994,15118,45995,13808,15066,15145,45878,13682,15136,15174,45748,13557,15203,15200,45616,13433,15270,15220,45474,13289,15338,15240,45325,13034,15382,15257,45159,12784,15413,15271,44896,12540,15440,15282,44529,12297,15463,15297,44155,11807,15484,15319,43539,11293,15504,15341,42520,10267,15521,15359,3648,34130,15538,13793,32929,14209,126,13846,35842,14276,2632,13846,37890,14276,4680,13846,39042,14276,5905,13846,39938,14276,6728,13846,40515,14276,7400,13846,41090,14276,7953,13846,41506,14276,8400,13846,41985,14277,8778,13847,42257,14277,9207,13847,42561,14277,9452,13848,42896,14278,9719,13849,43135,14278,10012,13850,43332,14280,10287,13852,43541,14282,10463,13854,43767,14283,10653,13857,44008,14285,10858,13860,44146,14288,11080,13864,44279,14291,11291,13870,44417,14295,11420,13876,44561,14299,11557,13884,44710,14305,11706,13895,44864,14313,11865,13907,45023,14322,12036,13925,45120,14335,12221,13948,45204,14344,12354,13975,45289,14354,12462,14010,45376,14367,12579,14053,45464,14383,12706,14097,45554,14397,12843,14147,45642,14412,12988,14207,45732,14430,13147,14275,45822,14448,13314,14339,45910,14464,13402,14372,45993,14474,13495,14411,46075,14487,13594,14452,46116,14497,13698,14495,46154,14504,13808,14539,46186,14506,13925,14591,46213,14507,14055,14638,46234,14498,14189,14685,46250,14485,14328,14732,46259,14466,14402,14781,46263,14444,14475,14830,46259,14417,14547,14872,46248,14380,14620,14915,46232,14341,14693,14960,46210,14264,14767,14998,46181,14167,14838,15036,46146,14062,14911,15072,46103,13951,14983,15104,46021,13830,15054,15135,45902,13703,15127,15161,45772,13575,15197,15189,45635,13447,15267,15212,45492,13316,15336,15231,45339,13058,15381,15251,45179,12811,15412,15267,44943,12563,15440,15277,44558,12319,15464,15295,44174,11835,15486,15317,43540,11306,15506,15340,42536,10285,15524,15359,33627,1886,15541,13586,32924,14032,116,13747,35816,14250,2530,13747,37864,14249,4577,13747,39026,14249,5790,13747,39912,14249,6626,13747,40493,14249,7320,13747,41074,14249,7838,13747,41485,14249,8322,13747,41959,14249,8676,13748,42239,14250,9078,13748,42539,14250,9372,13749,42869,14251,9623,13750,43119,14252,9898,13752,43312,14253,10201,13753,43520,14255,10385,13756,43743,14257,10565,13758,43980,14259,10758,13762,44130,14262,10968,13766,44261,14265,11194,13771,44397,14269,11350,13778,44539,14274,11482,13787,44686,14281,11623,13798,44838,14290,11775,13812,44995,14300,11939,13832,45106,14317,12117,13853,45188,14333,12299,13883,45274,14346,12403,13917,45359,14359,12517,13958,45447,14374,12640,14008,45538,14392,12775,14066,45629,14412,12921,14120,45717,14426,13075,14187,45807,14445,13243,14259,45895,14463,13366,14330,45981,14475,13459,14372,46063,14488,13558,14414,46110,14498,13661,14461,46148,14509,13771,14506,46183,14513,13887,14553,46212,14511,14012,14607,46235,14509,14149,14655,46251,14495,14287,14704,46262,14476,14383,14755,46267,14455,14457,14805,46264,14427,14531,14852,46255,14393,14606,14895,46238,14353,14679,14939,46216,14284,14753,14981,46186,14186,14827,15020,46152,14084,14900,15057,46110,13972,14972,15094,46044,13856,15045,15122,45928,13727,15117,15151,45797,13594,15190,15181,45655,13465,15262,15205,45510,13330,15334,15225,45355,13084,15381,15244,45188,12829,15413,15261,44975,12583,15441,15273,44606,12337,15466,15292,44198,11862,15489,15315,43569,11325,15509,15339,42526,10294,15528,15359,3985,34064,15545,13603,32924,14153,110,13650,35784,14219,2429,13650,37832,14219,4477,13649,39007,14217,5676,13649,39879,14217,6524,13649,40467,14217,7241,13649,41055,14217,7725,13649,41459,14217,8244,13649,41925,14217,8575,13650,42218,14218,8950,13650,42513,14218,9294,13651,42838,14219,9527,13652,43100,14220,9785,13654,43290,14222,10069,13656,43494,14223,10309,13658,43713,14225,10477,13660,43947,14227,10659,13664,44111,14230,10857,13668,44240,14234,11070,13674,44374,14238,11282,13681,44514,14244,11406,13690,44658,14251,11541,13701,44808,14260,11686,13717,44963,14274,11843,13737,45089,14292,12014,13762,45170,14312,12201,13791,45255,14335,12345,13827,45341,14350,12456,13873,45430,14369,12578,13927,45522,14390,12711,13977,45611,14406,12852,14037,45700,14423,13006,14105,45790,14442,13172,14178,45879,14460,13330,14258,45967,14478,13424,14338,46050,14491,13523,14380,46104,14502,13627,14425,46142,14510,13737,14471,46178,14515,13852,14519,46209,14516,13974,14570,46234,14511,14107,14626,46252,14504,14248,14676,46265,14487,14364,14726,46270,14462,14438,14777,46269,14435,14514,14828,46260,14403,14589,14872,46243,14362,14665,14921,46222,14304,14741,14964,46192,14209,14816,15005,46157,14102,14890,15041,46117,13989,14964,15080,46056,13874,15036,15112,45950,13746,15110,15144,45823,13616,15183,15173,45680,13483,15257,15197,45528,13346,15329,15219,45369,13112,15380,15239,45201,12853,15413,15256,44989,12602,15442,15270,44623,12352,15468,15289,44238,11898,15491,15313,43615,11346,15512,15338,42543,10312,15531,15360,4280,35342,15549,13531,32921,14148,102,13553,35745,14181,2329,13555,37793,14184,4377,13552,38986,14180,5563,13552,39840,14180,6424,13552,40437,14180,7159,13552,41034,14180,7612,13552,41430,14180,8144,13552,41887,14180,8475,13553,42194,14180,8824,13553,42483,14181,9216,13554,42801,14182,9433,13555,43078,14183,9674,13557,43263,14185,9939,13559,43465,14186,10228,13561,43680,14188,10391,13564,43908,14191,10562,13567,44089,14194,10747,13572,44215,14198,10948,13577,44347,14202,11165,13585,44485,14209,11332,13594,44626,14217,11460,13607,44774,14228,11598,13623,44926,14242,11748,13643,45069,14261,11913,13672,45151,14288,12093,13701,45234,14313,12288,13742,45321,14342,12397,13783,45407,14358,12514,13837,45499,14380,12644,13891,45589,14398,12784,13958,45680,14420,12937,14030,45772,14442,13104,14106,45863,14461,13280,14186,45950,14479,13389,14270,46035,14493,13489,14347,46097,14505,13594,14392,46135,14514,13704,14439,46171,14518,13820,14486,46202,14517,13939,14537,46231,14515,14068,14591,46252,14506,14208,14648,46264,14493,14345,14699,46272,14470,14420,14752,46272,14443,14496,14804,46264,14411,14573,14853,46249,14372,14651,14899,46227,14319,14728,14948,46199,14230,14805,14990,46163,14121,14881,15027,46121,14006,14955,15066,46067,13890,15029,15100,45959,13763,15103,15134,45843,13636,15177,15164,45705,13502,15250,15191,45552,13361,15326,15214,45388,13141,15380,15236,45215,12875,15414,15253,45009,12616,15444,15268,44631,12365,15470,15287,44245,11918,15494,15312,43667,11369,15515,15337,42654,10346,15535,15359,4367,35953,15554,13458,32919,14140,96,13454,35698,14133,2228,13456,37748,14137,4278,13456,38961,14137,5452,13456,39796,14137,6326,13456,40403,14137,7005,13456,41009,14137,7501,13456,41396,14137,7993,13457,41843,14138,8376,13457,42166,14138,8699,13458,42449,14139,9062,13458,42760,14139,9341,13460,43053,14140,9564,13461,43235,14142,9810,13463,43431,14144,10079,13465,43642,14146,10306,13468,43863,14149,10466,13472,44065,14152,10639,13477,44188,14157,10828,13483,44317,14162,11032,13491,44451,14170,11255,13500,44589,14178,11380,13515,44735,14192,11512,13530,44884,14207,11655,13554,45038,14231,11814,13579,45128,14253,11987,13615,45211,14289,12178,13653,45296,14321,12338,13697,45383,14347,12453,13753,45475,14370,12580,13815,45567,14394,12720,13876,45658,14413,12870,13947,45748,14434,13033,14024,45840,14453,13209,14105,45928,14471,13354,14191,46014,14488,13454,14281,46087,14500,13559,14356,46126,14511,13671,14408,46163,14520,13788,14457,46196,14521,13909,14507,46224,14516,14036,14558,46248,14508,14170,14614,46263,14494,14314,14672,46272,14478,14401,14724,46274,14448,14478,14777,46268,14416,14557,14830,46253,14380,14635,14878,46231,14334,14714,14927,46203,14240,14793,14971,46168,14135,14870,15014,46126,14025,14948,15052,46076,13903,15024,15089,45968,13778,15097,15123,45847,13649,15171,15156,45721,13519,15245,15184,45578,13379,15321,15210,45411,13167,15378,15232,45234,12897,15414,15251,45036,12636,15445,15266,44646,12379,15473,15286,44252,11940,15497,15311,43659,11382,15519,15337,42712,10371,15539,15359,36932,3264,15558,13367,32916,14098,88,13362,35653,14089,2133,13362,37699,14089,4181,13362,38933,14089,5343,13362,39747,14089,6229,13362,40364,14089,6853,13362,40981,14090,7392,13363,41359,14090,7844,13363,41794,14090,8279,13363,42135,14090,8577,13364,42410,14091,8911,13364,42713,14092,9250,13366,43024,14093,9456,13368,43202,14095,9684,13369,43394,14097,9933,13371,43599,14099,10205,13374,43814,14102,10371,13378,44038,14105,10533,13383,44157,14110,10709,13390,44283,14117,10902,13397,44413,14124,11111,13409,44549,14136,11302,13421,44690,14147,11426,13441,44838,14170,11565,13464,44990,14193,11717,13494,45102,14223,11884,13527,45185,14255,12069,13567,45269,14292,12273,13618,45358,14337,12394,13671,45448,14359,12518,13732,45540,14382,12655,13794,45631,14402,12803,13866,45722,14424,12964,13946,45815,14446,13141,14029,45905,14465,13320,14117,45992,14482,13420,14208,46074,14495,13526,14309,46116,14508,13639,14372,46153,14515,13756,14424,46187,14519,13879,14478,46217,14518,14007,14530,46241,14510,14139,14586,46262,14500,14280,14645,46272,14483,14383,14699,46275,14455,14461,14753,46269,14422,14539,14807,46257,14386,14620,14856,46235,14341,14700,14905,46207,14250,14779,14953,46171,14147,14860,14996,46130,14032,14939,15038,46082,13915,15017,15078,45975,13789,15093,15112,45856,13659,15169,15147,45726,13529,15244,15176,45585,13392,15318,15204,45433,13200,15377,15227,45257,12920,15414,15245,45066,12655,15446,15262,44671,12395,15475,15282,44263,11961,15500,15309,43661,11392,15523,15336,42628,10367,15544,15359,481,244,15563,13124,32909,13943,79,13227,35596,14035,2027,13229,37645,14037,4076,13229,38894,14037,5236,13229,39692,14037,6124,13229,40322,14037,6705,13229,40942,14037,7285,13230,41317,14037,7699,13230,41739,14037,8178,13231,42101,14038,8457,13232,42367,14038,8763,13233,42662,14039,9105,13236,42979,14041,9350,13239,43166,14043,9560,13243,43352,14044,9789,13248,43551,14047,10041,13254,43760,14050,10278,13261,43982,14054,10429,13272,44123,14059,10594,13284,44245,14066,10773,13301,44372,14075,10970,13318,44504,14088,11187,13333,44643,14104,11344,13353,44786,14125,11476,13378,44937,14153,11621,13406,45074,14183,11782,13443,45156,14221,11962,13489,45242,14268,12163,13535,45329,14310,12335,13589,45418,14345,12457,13652,45511,14371,12592,13720,45603,14395,12739,13795,45696,14418,12900,13875,45788,14441,13074,13960,45880,14460,13262,14049,45968,14478,13387,14142,46051,14491,13493,14238,46105,14501,13606,14338,46142,14509,13725,14392,46176,14515,13849,14450,46208,14518,13979,14503,46233,14510,14112,14557,46254,14497,14252,14613,46268,14482,14365,14673,46274,14460,14442,14727,46271,14427,14523,14782,46259,14390,14604,14835,46240,14347,14686,14886,46212,14264,14767,14936,46177,14160,14848,14980,46134,14044,14928,15023,46086,13923,15008,15062,45984,13798,15087,15099,45863,13666,15166,15133,45732,13533,15244,15165,45590,13397,15320,15194,45441,13209,15379,15217,45277,12938,15416,15239,45092,12677,15449,15257,44716,12412,15478,15279,44289,11984,15504,15308,43677,11405,15528,15335,42624,10377,15549,15360,4758,36203,15569,13022,32905,13953,72,13050,35538,13979,1843,13049,37585,13979,3890,13049,38827,13979,5132,13049,39633,13979,5939,13049,40275,13979,6560,13049,40874,13979,7181,13050,41271,13979,7557,13050,41680,13979,7993,13051,42063,13980,8340,13052,42321,13980,8619,13054,42604,13981,8931,13057,42912,13983,9247,13060,43127,13985,9439,13063,43307,13987,9649,13068,43497,13990,9882,13074,43701,13992,10136,13082,43915,13997,10327,13093,44086,14003,10481,13107,44204,14011,10649,13125,44327,14021,10834,13149,44456,14035,11038,13180,44591,14053,11263,13222,44731,14078,11389,13273,44879,14107,11529,13324,45034,14144,11685,13362,45126,14185,11859,13406,45210,14230,12054,13457,45298,14279,12270,13514,45387,14331,12399,13575,45479,14357,12531,13644,45572,14382,12676,13720,45667,14407,12836,13800,45759,14430,13009,13886,45851,14451,13197,13977,45941,14468,13355,14072,46027,14484,13462,14177,46093,14498,13576,14276,46130,14503,13695,14360,46165,14508,13821,14417,46196,14510,13951,14475,46222,14506,14086,14529,46244,14494,14225,14587,46260,14480,14353,14648,46270,14462,14427,14703,46270,14431,14505,14758,46260,14394,14587,14816,46242,14353,14670,14866,46216,14273,14753,14920,46182,14173,14837,14965,46140,14058,14919,15005,46090,13933,15e3,15051,45991,13809,15081,15087,45870,13676,15161,15124,45738,13542,15242,15158,45594,13405,15322,15187,45441,13224,15380,15212,45278,12952,15419,15237,45098,12686,15452,15254,44756,12428,15481,15276,44332,12016,15508,15304,43750,11432,15532,15334,42683,10397,15554,15359,5488,37013,15575,12852,32901,13893,65,12875,35472,13916,1662,12875,37520,13916,3710,12874,38754,13915,4942,12874,39568,13916,5758,12875,40224,13916,6419,12875,40801,13916,6992,12875,41221,13916,7419,12876,41614,13916,7813,12876,42022,13917,8226,12877,42270,13917,8479,12880,42541,13919,8763,12882,42838,13920,9078,12885,43084,13922,9321,12889,43258,13924,9513,12894,43441,13927,9726,12900,43637,13930,9960,12908,43842,13936,10218,12919,44046,13942,10371,12934,44160,13951,10527,12953,44278,13962,10701,12978,44403,13977,10893,13014,44534,14001,11108,13056,44672,14027,11305,13112,44818,14063,11440,13178,44970,14102,11591,13253,45092,14143,11759,13331,45178,14198,11950,13380,45264,14243,12160,13437,45354,14297,12342,13497,45444,14340,12471,13568,45539,14367,12615,13645,45633,14393,12774,13725,45727,14416,12946,13812,45818,14437,13132,13904,45910,14456,13322,14006,45998,14474,13431,14106,46079,14486,13544,14219,46118,14500,13666,14322,46152,14500,13792,14387,46184,14503,13925,14444,46211,14499,14062,14503,46233,14490,14203,14559,46250,14474,14342,14617,46259,14454,14415,14679,46264,14431,14492,14733,46260,14396,14571,14792,46245,14357,14655,14847,46221,14286,14740,14898,46187,14182,14824,14948,46146,14068,14909,14992,46096,13946,14991,15038,46001,13822,15073,15077,45879,13687,15157,15115,45747,13552,15240,15150,45601,13415,15320,15181,45443,13237,15382,15209,45275,12961,15421,15233,45096,12696,15455,15253,44753,12435,15485,15274,44358,12040,15512,15303,43836,11459,15537,15333,42822,10440,15560,15359,647,33473,15581,12723,32896,13866,59,12706,35402,13848,1488,12705,37449,13848,3535,12705,38674,13847,4745,12705,39497,13847,5584,12705,40169,13847,6283,12705,40722,13847,6796,12706,41167,13848,7286,12706,41544,13848,7638,12707,41971,13849,8041,12708,42215,13849,8343,12711,42474,13851,8599,12713,42759,13852,8883,12716,43038,13854,9198,12720,43203,13856,9382,12724,43380,13859,9576,12731,43567,13864,9790,12740,43764,13869,10027,12751,43973,13876,10264,12766,44112,13886,10410,12788,44226,13901,10573,12815,44347,13919,10754,12851,44475,13943,10957,12899,44610,13975,11186,12957,44752,14014,11354,13024,44902,14055,11500,13102,45058,14100,11663,13196,45141,14153,11848,13298,45228,14205,12054,13364,45318,14262,12286,13430,45410,14320,12416,13496,45503,14351,12557,13573,45598,14377,12713,13654,45692,14400,12884,13747,45788,14427,13072,13839,45879,14446,13273,13937,45967,14461,13400,14042,46051,14476,13515,14150,46104,14486,13637,14263,46139,14492,13765,14355,46170,14492,13898,14415,46198,14490,14037,14477,46221,14483,14180,14534,46238,14468,14327,14594,46249,14448,14406,14656,46254,14428,14482,14712,46252,14395,14561,14769,46244,14358,14641,14826,46224,14295,14725,14882,46193,14194,14812,14932,46152,14080,14897,14980,46105,13962,14983,15025,46016,13835,15066,15067,45892,13700,15151,15106,45755,13563,15236,15144,45609,13425,15320,15177,45451,13254,15382,15204,45279,12976,15422,15230,45093,12705,15458,15251,44743,12442,15490,15274,44340,12046,15517,15303,43806,11464,15543,15333,42912,10471,15566,15359,38921,4985,15588,12502,32888,13727,51,12538,35325,13769,1318,12542,37374,13774,3367,12542,38589,13774,4556,12542,39422,13774,5415,12542,40110,13774,6151,12542,40637,13774,6606,12543,41110,13775,7147,12543,41469,13775,7470,12544,41875,13775,7828,12545,42156,13776,8212,12547,42403,13778,8441,12550,42675,13779,8695,12552,42969,13781,8979,12557,43145,13784,9256,12562,43314,13787,9431,12569,43493,13792,9626,12578,43681,13798,9843,12590,43880,13806,10084,12607,44061,13819,10297,12628,44171,13833,10449,12658,44288,13855,10620,12698,44412,13885,10812,12747,44544,13920,11032,12808,44685,13962,11272,12878,44832,14008,11413,12957,44987,14055,11571,13055,45105,14113,11753,13154,45190,14161,11952,13275,45280,14222,12180,13359,45372,14281,12361,13424,45464,14326,12499,13503,45561,14359,12656,13590,45658,14388,12827,13678,45753,14410,13013,13771,45845,14430,13213,13873,45934,14449,13371,13976,46019,14461,13486,14087,46089,14473,13609,14199,46125,14478,13737,14319,46157,14482,13874,14387,46184,14480,14013,14451,46208,14476,14161,14508,46225,14459,14308,14569,46237,14442,14398,14634,46242,14421,14476,14691,46242,14390,14554,14749,46234,14356,14634,14807,46220,14297,14716,14863,46197,14204,14799,14917,46160,14096,14886,14967,46113,13976,14973,15013,46036,13846,15059,15056,45911,13713,15145,15099,45772,13577,15232,15137,45621,13436,15318,15170,45463,13272,15383,15200,45289,12990,15425,15228,45100,12717,15462,15250,44737,12447,15494,15272,44319,12050,15523,15301,43752,11456,15549,15332,42776,10445,15573,15360,36921,2158,15596,12390,32883,13701,45,12386,35246,13696,1158,12386,37293,13696,3206,12386,38499,13696,4375,12386,39341,13696,5254,12386,40047,13696,5907,12386,40546,13696,6425,12387,41048,13696,6900,12387,41388,13697,7309,12388,41773,13697,7625,12389,42091,13699,7983,12391,42327,13700,8290,12393,42584,13701,8516,12396,42863,13704,8769,12400,43084,13706,9052,12406,43244,13710,9292,12413,43413,13715,9469,12422,43592,13722,9666,12435,43782,13732,9889,12454,43983,13747,10139,12480,44113,13768,10331,12510,44226,13791,10492,12553,44347,13825,10675,12605,44476,13865,10885,12667,44613,13910,11125,12737,44758,13956,11330,12819,44912,14008,11485,12917,45066,14066,11660,13019,45151,14121,11857,13139,45241,14180,12080,13271,45333,14241,12309,13362,45426,14296,12447,13439,45523,14343,12601,13521,45619,14367,12770,13609,45715,14390,12955,13711,45811,14416,13157,13807,45899,14431,13341,13916,45986,14448,13458,14024,46065,14457,13581,14143,46110,14467,13712,14262,46142,14469,13848,14357,46170,14465,13990,14420,46193,14461,14138,14482,46210,14448,14288,14545,46223,14431,14390,14610,46229,14412,14468,14669,46229,14382,14549,14730,46222,14350,14630,14788,46208,14288,14710,14844,46187,14198,14793,14903,46161,14104,14877,14952,46122,13988,14962,15003,46058,13864,15052,15048,45936,13732,15141,15091,45799,13593,15230,15132,45648,13450,15319,15166,45483,13294,15385,15193,45306,13008,15428,15219,45112,12727,15467,15240,44756,12459,15500,15266,44326,12061,15530,15299,43734,11460,15557,15331,42647,10424,15581,15359,6094,37943,15605,12181,32876,13609,39,12185,35159,13612,1004,12185,37207,13612,3032,12187,38402,13613,4202,12186,39255,13613,5081,12186,39980,13613,5667,12187,40450,13613,6252,12187,40982,13613,6664,12188,41302,13614,7144,12190,41664,13614,7431,12193,42024,13616,7745,12196,42246,13617,8099,12201,42489,13619,8344,12207,42750,13621,8569,12215,43019,13624,8820,12226,43170,13628,9103,12241,43329,13634,9319,12261,43498,13642,9498,12289,43678,13655,9702,12311,43870,13674,9935,12336,44052,13695,10199,12371,44161,13725,10371,12417,44279,13765,10546,12466,44404,13802,10745,12534,44540,13855,10977,12607,44683,13906,11241,12688,44834,13958,11402,12780,44995,14012,11572,12888,45110,14072,11766,13008,45200,14135,11985,13140,45292,14195,12231,13281,45386,14251,12396,13371,45480,14303,12547,13455,45578,14345,12716,13550,45676,14374,12901,13643,45771,14393,13101,13741,45863,14410,13314,13850,45950,14427,13430,13965,46031,14441,13554,14080,46093,14448,13686,14203,46127,14454,13824,14324,46155,14451,13967,14393,46178,14446,14116,14456,46195,14436,14269,14518,46207,14417,14381,14586,46214,14400,14462,14648,46214,14373,14543,14708,46207,14340,14625,14770,46194,14273,14710,14827,46174,14186,14793,14885,46148,14095,14876,14939,46114,13988,14961,14990,46070,13872,15047,15039,45967,13746,15136,15078,45832,13601,15229,15120,45684,13456,15324,15155,45520,13309,15389,15186,45336,13021,15433,15213,45135,12740,15472,15238,44795,12469,15506,15264,44353,12083,15537,15297,43762,11472,15565,15330,42658,10429,15590,15359,6683,38455,15615,11894,32869,13517,33,11904,35068,13525,858,11904,37116,13525,2741,11904,38300,13525,3980,11904,39164,13525,4790,11904,39883,13525,5439,11905,40348,13525,6034,11905,40866,13525,6442,11906,41212,13526,6853,11908,41549,13527,7247,11911,41924,13528,7518,11914,42161,13529,7825,11919,42387,13531,8173,11925,42631,13534,8379,11934,42894,13537,8601,11945,43091,13542,8853,11961,43240,13549,9138,11985,43400,13560,9340,12017,43570,13575,9526,12058,43751,13594,9740,12118,43946,13623,9988,12191,44094,13656,10257,12283,44208,13697,10423,12341,44331,13743,10615,12405,44463,13793,10837,12476,44602,13844,11091,12566,44755,13908,11325,12654,44912,13958,11490,12764,45069,14022,11681,12882,45157,14082,11895,13013,45249,14144,12137,13153,45343,14200,12347,13305,45439,14253,12498,13394,45536,14313,12665,13485,45634,14350,12848,13578,45729,14369,13046,13684,45825,14393,13265,13795,45915,14411,13405,13903,45995,14421,13528,14022,46072,14431,13660,14146,46110,14437,13799,14271,46139,14437,13945,14367,46163,14432,14095,14432,46180,14422,14250,14492,46191,14403,14372,14563,46199,14388,14455,14624,46198,14359,14538,14686,46191,14318,14622,14747,46177,14243,14706,14806,46158,14163,14792,14864,46130,14069,14877,14917,46097,13964,14963,14970,46039,13855,15049,15021,45947,13738,15139,15066,45844,13605,15229,15109,45719,13468,15323,15150,45561,13325,15390,15183,45380,13049,15436,15212,45179,12764,15477,15237,44863,12487,15513,15263,44407,12110,15545,15296,43847,11501,15574,15330,42772,10465,15600,15359,6373,38194,15626,11637,32861,13430,28,11639,34973,13432,722,11639,37021,13432,2468,11639,38193,13432,3673,11639,39069,13432,4517,11639,39733,13433,5226,11640,40240,13433,5726,11640,40720,13433,6233,11642,41116,13433,6581,11644,41427,13434,6983,11646,41775,13436,7306,11650,42071,13437,7569,11654,42280,13439,7868,11661,42506,13442,8200,11669,42749,13446,8394,11681,43008,13451,8617,11700,43148,13461,8872,11725,43297,13474,9166,11759,43457,13491,9361,11810,43630,13518,9561,11871,43817,13549,9792,11952,44022,13590,10064,12050,44138,13636,10311,12163,44258,13685,10495,12289,44387,13737,10709,12362,44523,13790,10955,12443,44670,13845,11239,12542,44831,13909,11415,12647,44997,13969,11601,12763,45114,14029,11811,12892,45205,14089,12049,13034,45300,14149,12302,13187,45396,14206,12451,13336,45495,14265,12617,13421,45590,14309,12797,13521,45688,14349,12997,13622,45783,14368,13213,13733,45874,14388,13378,13848,45959,14402,13503,13967,46037,14413,13636,14089,46092,14418,13775,14222,46123,14423,13923,14339,46147,14415,14075,14407,46165,14407,14231,14469,46177,14389,14364,14534,46183,14369,14448,14603,46183,14348,14533,14664,46175,14294,14618,14729,46161,14223,14705,14787,46141,14139,14792,14849,46114,14050,14880,14904,46080,13949,14968,14958,45999,13837,15057,15008,45905,13721,15145,15055,45806,13594,15238,15101,45693,13465,15333,15144,45564,13329,15394,15180,45414,13076,15439,15211,45232,12793,15482,15237,44974,12511,15519,15263,44510,12165,15553,15295,44016,11546,15583,15329,43016,10534,15611,15359,37046,1856,15637,11390,32853,13333,23,11391,34872,13334,594,11392,36921,13335,2214,11393,38080,13335,3387,11393,38969,13335,4263,11393,39577,13335,4935,11393,40128,13336,5441,11394,40567,13336,5933,11395,41016,13336,6327,11397,41300,13338,6663,11400,41619,13339,7049,11403,41969,13341,7330,11408,42168,13343,7585,11415,42375,13346,7877,11424,42598,13351,8203,11438,42838,13359,8398,11457,43051,13369,8625,11486,43191,13386,8890,11525,43341,13408,9202,11581,43506,13441,9394,11644,43686,13475,9611,11727,43884,13519,9869,11825,44064,13566,10170,11939,44181,13619,10382,12068,44307,13672,10588,12221,44443,13733,10829,12335,44588,13787,11105,12429,44744,13848,11344,12536,44911,13912,11527,12652,45070,13973,11734,12780,45162,14033,11970,12916,45255,14088,12231,13077,45352,14153,12407,13242,45450,14209,12571,13365,45547,14258,12751,13462,45644,14308,12949,13564,45738,14343,13163,13675,45831,14363,13354,13787,45919,14375,13479,13909,45999,14390,13611,14031,46068,14395,13750,14160,46105,14399,13898,14288,46130,14394,14052,14381,46150,14391,14214,14446,46163,14376,14357,14513,46170,14357,14441,14581,46169,14332,14528,14644,46161,14269,14615,14710,46146,14202,14703,14775,46125,14128,14794,14833,46096,14032,14883,14890,46044,13931,14974,14944,45961,13820,15065,14998,45866,13705,15157,15047,45759,13582,15250,15095,45642,13453,15347,15136,45513,13318,15402,15174,45369,13058,15448,15207,45205,12791,15490,15237,44995,12520,15527,15262,44603,12211,15561,15293,44152,11608,15593,15328,43262,10655,15622,15360,40749,6775,15651,11040,32845,13126,18,11068,34720,13154,478,11069,36769,13156,1913,11070,37962,13156,3124,11069,38817,13156,3963,11070,39413,13156,4570,11071,40010,13157,5178,11072,40406,13157,5576,11075,40861,13159,6046,11079,41168,13161,6369,11083,41456,13163,6686,11091,41772,13168,7054,11100,42051,13173,7324,11115,42238,13181,7572,11135,42441,13194,7862,11167,42660,13214,8197,11211,42897,13242,8398,11270,43082,13284,8638,11316,43224,13328,8926,11372,43381,13363,9243,11439,43553,13402,9447,11522,43742,13447,9690,11622,43952,13499,9980,11736,44105,13552,10280,11869,44229,13610,10480,12012,44363,13665,10713,12182,44507,13728,10984,12328,44660,13789,11280,12433,44823,13851,11459,12547,44996,13911,11662,12674,45116,13973,11894,12809,45210,14029,12153,12968,45308,14095,12367,13131,45405,14148,12528,13307,45503,14201,12707,13408,45600,14255,12903,13501,45691,14286,13113,13616,45786,14334,13330,13734,45876,14355,13455,13851,45956,14365,13586,13983,46032,14379,13729,14111,46088,14382,13878,14241,46114,14378,14032,14354,46134,14372,14193,14423,46148,14362,14347,14489,46154,14342,14433,14559,46155,14307,14522,14626,46149,14249,14612,14692,46134,14183,14702,14755,46111,14102,14793,14816,46082,14013,14886,14876,46012,13914,14979,14933,45925,13805,15073,14986,45827,13690,15168,15038,45716,13568,15265,15086,45593,13438,15361,15130,45457,13298,15412,15170,45305,13033,15459,15204,45136,12765,15501,15234,44851,12495,15539,15262,44467,12159,15574,15295,44067,11572,15606,15328,43249,10655,15636,15360,41558,7713,15665,10651,32836,12935,14,10658,34502,12943,372,10659,36550,12945,1489,10659,37791,12944,2700,10657,38597,12942,3539,10660,39243,12945,4240,10660,39839,12945,4760,10662,40239,12946,5252,10665,40643,12948,5624,10668,41030,12950,6059,10673,41285,12953,6356,10680,41567,12958,6656,10691,41875,12964,7007,10706,42096,12974,7295,10731,42278,12992,7543,10768,42477,13020,7840,10822,42696,13060,8195,10896,42938,13115,8413,10989,43106,13181,8677,11113,43257,13265,8998,11250,43421,13330,9299,11343,43606,13380,9532,11438,43806,13429,9808,11557,44030,13488,10139,11680,44150,13540,10382,11830,44283,13603,10611,11985,44422,13655,10872,12169,44574,13717,11178,12329,44735,13778,11397,12447,44906,13844,11597,12571,45070,13905,11825,12706,45163,13963,12081,12859,45260,14025,12328,13016,45356,14077,12487,13193,45454,14131,12663,13355,45555,14197,12861,13456,45650,14243,13072,13562,45741,14280,13301,13676,45830,14314,13430,13802,45914,14344,13564,13924,45988,14352,13704,14051,46053,14356,13851,14189,46096,14359,14009,14324,46118,14353,14171,14398,46134,14344,14338,14470,46143,14327,14426,14539,46144,14284,14515,14604,46137,14225,14606,14671,46122,14160,14699,14740,46101,14089,14794,14802,46066,13999,14890,14861,45991,13896,14985,14920,45900,13794,15081,14976,45798,13678,15181,15031,45683,13554,15283,15080,45552,13426,15372,15124,45408,13273,15423,15164,45247,13006,15471,15200,45067,12735,15514,15230,44694,12466,15553,15261,44294,12087,15588,15292,43721,11485,15622,15328,42696,10471,15654,15360,4540,35472,15684,10284,32827,12711,11,10295,34276,12726,278,10294,36324,12725,1113,10294,37536,12725,2276,10294,38372,12725,3163,10295,39065,12726,3795,10295,39584,12726,4337,10297,40065,12727,4811,10299,40416,12729,5248,10303,40814,12731,5584,10308,41109,12735,5983,10315,41354,12740,6301,10328,41622,12750,6586,10347,41917,12766,6932,10377,42113,12792,7260,10422,42293,12833,7520,10481,42494,12881,7840,10560,42719,12946,8214,10665,42975,13028,8459,10784,43133,13112,8759,10927,43293,13205,9126,11098,43470,13307,9392,11274,43664,13357,9657,11388,43882,13416,9977,11513,44074,13471,10295,11653,44202,13527,10516,11814,44341,13587,10774,11992,44489,13646,11073,12192,44648,13707,11341,12352,44816,13771,11538,12474,44992,13832,11761,12604,45115,13888,12013,12756,45210,13953,12292,12917,45308,14010,12450,13107,45411,14083,12629,13292,45506,14132,12819,13397,45601,14172,13027,13503,45695,14212,13255,13622,45785,14261,13407,13738,45867,14284,13538,13862,45944,14306,13679,13998,46013,14329,13829,14131,46070,14334,13984,14259,46099,14316,14147,14375,46118,14321,14321,14441,46128,14285,14415,14514,46133,14251,14507,14585,46129,14203,14601,14653,46116,14139,14695,14718,46096,14063,14793,14786,46054,13982,14891,14848,45979,13886,14991,14909,45887,13782,15090,14969,45786,13669,15196,15025,45667,13547,15302,15076,45532,13416,15385,15125,45384,13258,15440,15164,45214,12991,15490,15187,44995,12709,15536,15218,44584,12436,15575,15254,44154,12011,15610,15292,43385,11400,15643,15327,41863,10275,15675,15359,9031,40817,15706,9694,32818,12481,7,9713,34041,12497,196,9714,36089,12497,785,9714,37272,12497,1769,9713,38136,12496,2598,9715,38853,12498,3284,9717,39320,12499,3843,9721,39834,12500,4311,9725,40182,12502,4723,9733,40518,12505,5171,9743,40894,12510,5473,9761,41134,12518,5842,9793,41365,12534,6221,9839,41621,12558,6506,9912,41910,12597,6865,10013,42110,12647,7244,10148,42296,12712,7533,10282,42510,12793,7899,10381,42749,12871,8272,10503,43014,12962,8555,10647,43167,13060,8904,10806,43337,13154,9271,10990,43525,13254,9527,11213,43737,13340,9836,11362,43967,13398,10203,11498,44123,13451,10434,11656,44261,13513,10689,11828,44405,13570,10979,12017,44560,13627,11290,12234,44725,13690,11483,12384,44899,13756,11704,12517,45068,13820,11953,12659,45162,13878,12232,12831,45262,13952,12419,12997,45357,14002,12588,13177,45452,14050,12775,13343,45550,14101,12985,13456,45646,14160,13212,13564,45734,14191,13382,13682,45820,14223,13514,13815,45902,14263,13656,13938,45970,14272,13802,14067,46031,14273,13958,14212,46082,14283,14124,14346,46100,14276,14296,14418,46114,14259,14406,14492,46120,14227,14498,14558,46119,14173,14593,14636,46112,14132,14693,14704,46095,14055,14793,14774,46058,13978,14895,14838,45990,13882,14999,14905,45906,13784,15107,14965,45803,13671,15215,15022,45684,13546,15329,15073,45549,13411,15404,15109,45390,13231,15460,15151,45210,12964,15510,15187,44966,12696,15554,15220,44536,12422,15595,15256,44083,11970,15631,15293,43197,11353,15667,15327,40825,10047,15700,15359,9729,41532,15732,9162,32809,12251,5,9155,33801,12245,127,9149,35847,12239,511,9149,37e3,12239,1151,9150,37895,12239,2051,9152,38476,12241,2640,9156,39046,12242,3227,9161,39464,12245,3687,9171,39940,12250,4175,9188,40213,12259,4528,9215,40519,12275,4970,9238,40862,12295,5326,9277,41105,12321,5688,9338,41328,12360,6152,9426,41588,12416,6464,9539,41886,12480,6869,9677,42107,12553,7281,9842,42305,12629,7616,10050,42534,12720,8046,10260,42791,12806,8385,10399,43046,12902,8719,10548,43207,12989,9122,10735,43393,13100,9419,10938,43592,13200,9714,11175,43816,13312,10069,11353,44046,13369,10364,11503,44178,13426,10611,11683,44324,13496,10901,11872,44477,13557,11233,12086,44640,13621,11439,12300,44807,13677,11652,12432,44988,13745,11899,12570,45112,13802,12171,12713,45204,13850,12379,12900,45304,13928,12552,13072,45400,13975,12738,13260,45493,14021,12938,13402,45592,14088,13165,13507,45680,14119,13357,13620,45767,14149,13486,13751,45849,14192,13626,13874,45922,14207,13772,14021,45991,14237,13932,14153,46047,14233,14098,14308,46086,14245,14271,14389,46102,14216,14394,14460,46111,14185,14488,14539,46113,14157,14585,14611,46106,14105,14685,14681,46093,14044,14790,14757,46060,13972,14894,14825,46003,13881,15004,14891,45928,13779,15117,14957,45835,13669,15234,15008,45724,13538,15354,15062,45593,13409,15418,15111,45436,13248,15475,15151,45254,12980,15527,15190,45045,12712,15575,15223,44601,12433,15617,15258,44128,11988,15657,15295,43225,11356,15694,15328,40499,9987,15730,15359,9917,41746,15763,8304,32799,11762,2,8300,33550,11755,73,8301,35357,11756,292,8300,36576,11755,659,8300,37405,11754,1178,8306,38085,11762,1865,8307,38622,11761,2398,8314,39083,11765,2962,8324,39449,11773,3379,8346,39867,11790,3852,8386,40142,11824,4289,8450,40420,11879,4715,8554,40750,11967,5210,8700,41052,12083,5613,8877,41282,12204,6149,9112,41558,12321,6516,9297,41878,12392,6998,9461,42117,12473,7397,9651,42331,12556,7800,9875,42576,12643,8251,10123,42851,12726,8566,10331,43086,12822,8958,10506,43263,12926,9327,10703,43458,13030,9617,10926,43673,13137,9961,11182,43911,13253,10306,11374,44101,13345,10547,11540,44240,13408,10828,11718,44387,13466,11149,11911,44542,13521,11390,12141,44711,13588,11603,12344,44885,13656,11842,12478,45059,13714,12107,12622,45149,13767,12344,12776,45241,13817,12507,12963,45339,13889,12693,13149,45433,13936,12892,13340,45530,14e3,13113,13439,45618,14030,13328,13566,45709,14091,13458,13682,45793,14112,13595,13804,45872,14129,13743,13955,45944,14175,13901,14086,46004,14174,14064,14245,46060,14196,14242,14357,46087,14172,14377,14439,46102,14168,14474,14511,46108,14132,14573,14582,46110,14081,14679,14664,46101,14035,14784,14736,46084,13964,14894,14811,46036,13886,15005,14870,45971,13773,15125,14938,45882,13668,15244,15e3,45783,13550,15368,15062,45651,13428,15429,15110,45500,13280,15491,15154,45322,13011,15547,15193,45123,12747,15597,15226,44753,12468,15643,15261,44286,12061,15686,15296,43551,11433,15726,15329,42008,10283,15766,15360,9326,41184,15803,7134,32788,11226,1,7164,33294,11257,32,7164,34845,11256,132,7162,36e3,11249,298,7170,36893,11262,538,7173,37485,11264,864,7182,38047,11269,1306,7197,38476,11277,1909,7231,38947,11299,2403,7300,39251,11344,3018,7413,39623,11413,3498,7583,40010,11509,4133,7812,40294,11624,4622,8101,40643,11749,5221,8317,41009,11873,5707,8519,41257,12e3,6258,8784,41556,12158,6710,9085,41902,12299,7234,9321,42143,12375,7615,9530,42375,12462,8104,9775,42639,12554,8453,10057,42940,12649,8834,10311,43141,12752,9256,10498,43330,12856,9538,10706,43535,12960,9871,10955,43762,13079,10254,11232,44010,13197,10488,11392,44150,13298,10755,11567,44293,13367,11068,11747,44439,13417,11340,11969,44603,13486,11547,12197,44765,13542,11773,12365,44934,13594,12027,12520,45088,13670,12304,12666,45178,13721,12463,12829,45271,13768,12640,13025,45367,13838,12837,13212,45459,13880,13048,13381,45556,13950,13286,13487,45645,13984,13424,13616,45731,14036,13560,13739,45815,14063,13708,13884,45893,14106,13865,14011,45958,14109,14028,14170,46020,14138,14206,14316,46069,14134,14363,14407,46093,14134,14460,14484,46105,14111,14560,14566,46111,14085,14665,14630,46108,14015,14773,14718,46096,13971,14884,14786,46078,13886,15002,14857,46033,13794,15131,14934,45957,13701,15253,14996,45875,13583,15377,15059,45761,13463,15442,15113,45625,13334,15508,15158,45457,13089,15566,15196,45268,12819,15623,15233,45054,12542,15673,15264,44594,12214,15721,15299,44101,11597,15768,15330,43122,10606,15812,15361,37935,4495,15855,5096,32778,10200,0,5135,33034,10247,8,5135,33831,10243,33,5115,34978,10181,76,5142,35876,10248,144,5168,36479,10264,248,5227,37051,10301,417,5371,37552,10393,709,5611,38056,10525,1215,5970,38509,10692,2063,6303,39010,10880,2773,6617,39396,11078,3482,7006,39881,11273,4213,7338,40212,11390,4838,7635,40584,11507,5424,8023,41002,11650,6053,8328,41272,11786,6519,8600,41592,11943,7081,8920,41965,12104,7488,9250,42187,12263,7949,9465,42432,12361,8361,9705,42703,12443,8715,9985,43009,12530,9150,10277,43183,12630,9448,10458,43369,12721,9759,10682,43581,12834,10135,10917,43807,12928,10405,11180,44042,13030,10659,11390,44178,13165,10958,11562,44319,13273,11279,11752,44470,13347,11472,11992,44635,13421,11696,12226,44803,13475,11944,12401,44981,13547,12226,12541,45106,13599,12410,12725,45203,13679,12587,12884,45294,13721,12773,13102,45394,13800,12989,13321,45490,13870,13221,13423,45583,13907,13390,13559,45675,13976,13527,13675,45759,14001,13669,13814,45839,14044,13823,13949,45916,14065,13990,14099,45981,14089,14163,14242,46038,14090,14341,14367,46082,14094,14438,14440,46102,14070,14543,14526,46111,14061,14646,14600,46120,14012,14763,14688,46115,13974,14876,14764,46106,13907,15e3,14838,46099,13824,15145,14919,46062,13737,15276,14987,45999,13630,15392,15048,45914,13511,15468,15113,45777,13390,15527,15160,45631,13202,15594,15201,45461,12930,15657,15247,45262,12653,15709,15277,45041,12377,15765,15303,44581,11862,15822,15332,44084,11189,15875,15360,43077,9415,15926,103,32769,8184,0,0,32769,474,0,16,32795,3098,0,58,32874,3546,1,138,33061,4154,5,406,33524,5167,21,764,34261,5609,62,1629,35287,6388,172,2461,36132,6980,396,3275,36930,7490,832,4728,38103,9755,2190,5292,38665,10070,3071,5942,39196,10423,3812,6285,39637,10528,4449,6920,40175,10971,5242,7264,40486,11087,5724,7353,40845,11021,6247,7967,41209,11412,6779,8305,41521,11539,7289,8566,41878,11664,7689,9007,42162,11904,8214,9299,42402,12045,8534,9515,42674,12190,8926,9861,43008,12373,9325,10147,43171,12441,9603,10368,43368,12534,9954,10617,43585,12667,10305,10837,43812,12753,10541,11157,44049,12892,10821,11356,44184,12988,11143,11558,44333,13138,11391,11783,44493,13287,11606,11989,44649,13348,11838,12279,44823,13429,12110,12397,44993,13463,12345,12570,45117,13546,12513,12709,45208,13580,12694,12916,45305,13661,12901,13145,45401,13743,13124,13312,45492,13762,13336,13443,45587,13839,13469,13569,45678,13892,13612,13686,45765,13917,13764,13833,45845,13967,13926,14001,45920,14022,14099,14110,45993,14003,14290,14290,46047,14039,14407,14377,46096,14017,14519,14476,46107,14037,14617,14539,46136,13988,14752,14627,46156,13962,14891,14716,46159,13925,15023,14811,46148,13879,15150,14888,46152,13800,15325,14964,46135,13708,15423,15039,46098,13604,15498,15099,46020,13484,15572,15172,45893,13361,15641,15229,45732,13138,15699,15258,45571,12860,15774,15287,45384,12600,15844,15318,45173,12308,15908,15324,44832,11720,15974,15352,44332,10818,16033]),ir=new Uint16Array([15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,2,0,0,15359,8,0,0,15359,22,0,0,15359,56,0,0,15358,126,0,0,15356,255,0,0,15349,446,0,0,15320,397,0,0,15293,34,0,0,15292,67,0,0,15289,124,0,0,15285,214,0,0,15278,340,0,0,15265,470,0,0,15239,467,0,0,15209,268,0,0,15198,394,0,0,15180,523,0,9232,15153,584,0,10776,15116,436,0,11540,15094,568,0,12060,15065,659,0,12434,15027,625,0,12694,14993,658,0,12954,14957,729,0,13214,14913,675,0,13393,14876,751,0,13523,14833,767,0,13653,14789,763,0,13783,14746,800,0,13913,14699,773,0,14043,14654,812,0,14173,14606,779,0,14303,14561,811,0,14384,14513,779,0,14449,14468,800,0,14514,14420,770,0,14579,14376,778,0,14644,14324,753,0,14709,14237,747,0,14774,14150,727,0,14839,14065,709,0,14904,13984,694,0,14969,13903,666,0,15034,13827,655,0,15099,13751,620,0,15164,13680,613,0,15229,13609,574,0,15294,13545,569,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,2,0,0,15359,8,0,0,15359,23,0,0,15359,58,0,0,15358,129,0,0,15356,261,0,0,15349,450,0,0,15319,358,0,0,15293,36,0,0,15292,70,0,0,15289,128,0,0,15285,219,0,0,15278,346,0,0,15264,473,0,2266,15238,455,0,6406,15209,275,0,8305,15198,401,0,9473,15180,528,0,10377,15153,581,0,11060,15118,486,0,11580,15094,575,0,12062,15065,661,0,12434,15027,624,0,12694,14993,665,0,12954,14957,730,0,13214,14915,703,0,13393,14876,756,0,13523,14833,764,0,13653,14789,769,0,13783,14746,800,0,13913,14699,789,0,14043,14654,813,0,14173,14607,799,0,14303,14561,812,0,14384,14513,797,0,14449,14467,800,0,14514,14421,784,0,14579,14375,777,0,14644,14325,761,0,14709,14236,747,0,14774,14150,731,0,14839,14065,712,0,14904,13983,695,0,14969,13904,674,0,15034,13827,655,0,15099,13752,632,0,15164,13680,612,0,15229,13611,589,0,15294,13545,568,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,3,0,0,15359,10,0,0,15359,26,0,0,15359,63,0,0,15358,139,0,0,15356,277,0,0,15348,460,0,0,15317,280,0,0,15293,40,0,0,15292,77,0,0,15289,139,0,0,15285,235,0,41,15278,364,0,4667,15263,480,0,7045,15237,415,0,8400,15211,328,0,9393,15197,423,0,10202,15179,544,0,10741,15152,572,0,11320,15120,536,0,11694,15093,596,0,12120,15064,666,0,12440,15028,657,0,12694,14992,690,0,12954,14956,732,0,13214,14916,744,0,13393,14875,769,0,13523,14833,783,0,13653,14789,803,0,13783,14745,807,0,13913,14700,825,0,14043,14653,819,0,14173,14607,832,0,14303,14560,819,0,14384,14514,826,0,14449,14467,809,0,14514,14421,810,0,14579,14375,791,0,14644,14325,783,0,14709,14237,764,0,14774,14150,748,0,14839,14066,730,0,14904,13984,707,0,14969,13904,691,0,15034,13827,665,0,15099,13753,648,0,15164,13680,621,0,15229,13612,603,0,15294,13545,576,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,4,0,0,15359,12,0,0,15359,31,0,0,15359,73,0,0,15358,157,0,0,15356,304,0,0,15347,470,0,0,15319,250,0,0,15294,63,0,0,15291,90,0,0,15289,158,0,652,15285,262,0,5104,15277,394,0,7061,15262,489,0,8306,15237,402,0,9252,15214,387,0,9921,15196,459,0,10507,15178,566,0,11027,15150,559,0,11452,15122,589,0,11805,15092,634,0,12202,15062,670,0,12464,15028,703,0,12702,14992,739,0,12954,14955,747,0,13214,14916,793,0,13393,14874,800,0,13523,14833,824,0,13653,14789,842,0,13783,14744,843,0,13913,14700,862,0,14043,14653,857,0,14173,14607,865,0,14303,14560,859,0,14384,14514,856,0,14449,14467,848,0,14514,14421,835,0,14579,14375,826,0,14644,14326,808,0,14709,14237,794,0,14774,14151,775,0,14839,14067,756,0,14904,13985,735,0,14969,13905,711,0,15034,13828,692,0,15099,13753,664,0,15164,13682,645,0,15229,13612,617,0,15294,13546,598,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,2,0,0,15359,6,0,0,15359,16,0,0,15359,39,0,0,15359,88,0,0,15358,183,0,0,15355,341,0,0,15345,468,0,0,15320,234,0,0,15298,108,0,0,15291,109,0,795,15289,187,0,4949,15284,301,0,6831,15276,434,0,8113,15260,490,0,8986,15238,419,0,9666,15216,449,0,10313,15195,509,0,10752,15176,592,0,11268,15150,588,0,11568,15123,651,0,11908,15092,692,0,12287,15060,697,0,12495,15029,761,0,12721,14992,791,0,12961,14954,797,0,13214,14916,848,0,13393,14874,850,0,13523,14832,877,0,13653,14789,887,0,13783,14744,903,0,13913,14699,904,0,14043,14653,916,0,14173,14607,908,0,14303,14561,914,0,14384,14514,899,0,14449,14468,897,0,14514,14421,880,0,14579,14376,869,0,14644,14326,851,0,14709,14238,832,0,14774,14152,814,0,14839,14068,791,0,14904,13986,770,0,14969,13906,746,0,15034,13829,722,0,15099,13755,698,0,15164,13683,672,0,15229,13614,648,0,15294,13547,622,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,3,0,0,15359,8,0,0,15359,21,0,0,15359,50,0,0,15359,108,0,0,15358,218,0,0,15355,389,0,0,15342,430,0,0,15321,220,0,0,15302,145,0,470,15291,135,0,4530,15289,226,0,6512,15284,353,0,7777,15275,482,0,8691,15258,472,0,9435,15238,454,0,10052,15218,518,0,10523,15195,584,0,10972,15173,614,0,11378,15150,644,0,11674,15123,723,0,12005,15092,751,0,12329,15059,759,0,12529,15028,831,0,12745,14992,843,0,12976,14954,876,0,13220,14915,908,0,13393,14875,928,0,13523,14832,947,0,13653,14789,960,0,13783,14744,974,0,13913,14699,974,0,14043,14653,982,0,14173,14607,979,0,14303,14560,973,0,14384,14514,968,0,14449,14468,953,0,14514,14422,944,0,14579,14376,925,0,14644,14327,908,0,14709,14239,887,0,14774,14153,863,0,14839,14069,842,0,14904,13987,815,0,14969,13908,792,0,15034,13831,763,0,15099,13756,739,0,15164,13684,709,0,15229,13616,685,0,15294,13549,655,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,4,0,0,15359,12,0,0,15359,28,0,0,15359,64,0,0,15358,135,0,0,15357,263,0,0,15354,445,0,0,15338,346,0,0,15322,219,0,117,15306,178,0,3997,15291,171,0,6177,15288,278,0,7448,15283,417,0,8417,15273,532,0,9228,15256,471,0,9760,15239,508,0,10328,15219,598,0,10719,15196,666,0,11174,15171,645,0,11479,15149,721,0,11771,15123,805,0,12096,15092,809,0,12370,15059,854,0,12563,15027,910,0,12772,14991,929,0,12995,14954,975,0,13231,14914,982,0,13395,14874,1024,0,13523,14831,1029,0,13653,14788,1052,0,13783,14744,1055,0,13913,14699,1067,0,14043,14653,1062,0,14173,14607,1067,0,14303,14560,1055,0,14384,14514,1049,0,14449,14468,1033,0,14514,14422,1015,0,14579,14376,1e3,0,14644,14328,975,0,14709,14240,954,0,14774,14154,929,0,14839,14070,902,0,14904,13989,875,0,14969,13909,844,0,15034,13833,819,0,15099,13758,785,0,15164,13687,760,0,15229,13617,726,0,15294,13552,701,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,2,0,0,15359,7,0,0,15359,17,0,0,15359,38,0,0,15359,84,0,0,15358,170,0,0,15357,320,0,0,15353,504,0,0,15337,310,0,2,15323,225,0,3136,15308,211,0,5591,15292,226,0,7124,15288,343,0,8147,15282,495,0,8873,15271,576,0,9504,15255,511,0,10075,15239,581,0,10501,15220,691,0,10902,15196,746,0,11313,15170,723,0,11573,15148,822,0,11863,15122,894,0,12182,15092,907,0,12409,15059,970,0,12598,15025,993,0,12800,14991,1044,0,13017,14953,1082,0,13245,14913,1096,0,13399,14873,1131,0,13524,14831,1145,0,13653,14788,1160,0,13783,14744,1169,0,13913,14699,1173,0,14043,14653,1171,0,14173,14607,1164,0,14303,14560,1160,0,14384,14514,1143,0,14449,14468,1131,0,14514,14422,1110,0,14579,14377,1086,0,14644,14329,1063,0,14709,14242,1033,0,14774,14156,1008,0,14839,14072,975,0,14904,13991,946,0,14969,13912,914,0,15034,13835,880,0,15099,13761,850,0,15164,13689,814,0,15229,13620,784,0,15294,13554,749,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,4,0,0,15359,10,0,0,15359,23,0,0,15359,52,0,0,15359,109,0,0,15358,215,0,0,15357,390,0,0,15351,552,0,0,15336,301,0,1825,15324,241,0,5004,15311,248,0,6591,15295,300,0,7708,15287,426,0,8547,15281,584,0,9278,15268,599,0,9777,15254,576,0,10311,15239,680,0,10666,15220,797,0,11077,15196,812,0,11403,15170,842,0,11663,15147,942,0,11950,15121,985,0,12265,15091,1036,0,12447,15059,1102,0,12632,15024,1112,0,12830,14990,1181,0,13040,14952,1198,0,13263,14913,1241,0,13404,14872,1253,0,13527,14831,1286,0,13653,14787,1285,0,13783,14743,1305,0,13913,14698,1299,0,14043,14653,1302,0,14173,14607,1292,0,14303,14561,1279,0,14384,14514,1264,0,14449,14468,1241,0,14514,14423,1222,0,14579,14378,1193,0,14644,14331,1164,0,14709,14244,1133,0,14774,14158,1096,0,14839,14074,1067,0,14904,13993,1029,0,14969,13914,996,0,15034,13837,957,0,15099,13764,923,0,15164,13692,884,0,15229,13623,849,0,15294,13557,812,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,2,0,0,15359,6,0,0,15359,15,0,0,15359,33,0,0,15359,70,0,0,15359,142,0,0,15358,271,0,0,15357,474,0,0,15349,564,0,409,15335,299,0,4170,15324,267,0,6137,15312,298,0,7326,15298,386,0,8262,15286,526,0,8945,15279,681,0,9516,15266,625,0,10048,15253,676,0,10460,15239,804,0,10826,15220,914,0,11244,15195,906,0,11488,15170,989,0,11748,15145,1078,0,12034,15119,1106,0,12316,15091,1191,0,12485,15058,1245,0,12666,15024,1278,0,12859,14989,1337,0,13065,14952,1363,0,13282,14913,1406,0,13411,14871,1417,0,13531,14830,1443,0,13655,14787,1453,0,13783,14743,1456,0,13913,14698,1461,0,14043,14652,1448,0,14173,14607,1443,0,14303,14561,1424,0,14384,14515,1406,0,14449,14469,1380,0,14514,14423,1348,0,14579,14378,1320,0,14644,14333,1283,0,14709,14245,1249,0,14774,14160,1211,0,14839,14077,1170,0,14904,13996,1133,0,14969,13917,1087,0,15034,13841,1049,0,15099,13766,1004,0,15164,13695,966,0,15229,13626,922,0,15294,13561,884,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,2,0,0,15359,4,0,0,15359,9,0,0,15359,21,0,0,15359,46,0,0,15359,94,0,0,15359,185,0,0,15358,342,0,0,15356,572,0,3,15346,494,0,3057,15335,323,0,5407,15325,305,0,6836,15314,366,0,7838,15301,487,0,8598,15285,648,0,9285,15277,776,0,9754,15264,705,0,10278,15252,801,0,10606,15238,953,0,10981,15219,1036,0,11334,15195,1052,0,11570,15171,1165,0,11830,15143,1233,0,12114,15118,1280,0,12355,15090,1378,0,12521,15057,1405,0,12699,15023,1479,0,12889,14987,1503,0,13091,14951,1561,0,13303,14912,1585,0,13419,14871,1616,0,13536,14829,1624,0,13658,14787,1646,0,13784,14742,1642,0,13913,14698,1645,0,14043,14653,1634,0,14173,14607,1615,0,14303,14561,1598,0,14384,14515,1565,0,14449,14469,1539,0,14514,14424,1504,0,14579,14379,1465,0,14644,14335,1430,0,14709,14248,1382,0,14774,14163,1341,0,14839,14080,1293,0,14904,13999,1246,0,14969,13920,1201,0,15034,13844,1151,0,15099,13770,1108,0,15164,13699,1058,0,15229,13631,1015,0,15294,13564,966,0,15360,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15360,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,0,0,0,15359,1,0,0,15359,1,0,0,15359,3,0,0,15359,7,0,0,15359,15,0,0,15359,31,0,0,15359,63,0,0,15359,126,0,0,15359,240,0,0,15358,431,0,0,15355,680,0,1248,15344,463,0,4574,15334,350,0,6300,15325,361,0,7414,15316,454,0,8296,15303,612,0,8951,15287,796,0,9495,15275,854,0,9994,15263,821,0,10410,15251,958,0,10748,15237,1126,0,11132,15217,1153,0,11412,15195,1238,0,11649,15171,1364,0,11909,15143,1400,0,12192,15116,1496,0,12393,15088,1584,0,12557,15057,1626,0,12732,15023,1702,0,12919,14986,1732,0,13117,14950,1794,0,13318,14911,1813,0,13428,14870,1847,0,13543,14828,1853,0,13662,14786,1865,0,13786,14742,1869,0,13913,14697,1852,0,14043,14652,1846,0,14173,14607,1821,0,14303,14561,1794,0,14384,14515,1765,0,14449,14470,1722,0,14514,14425,1686,0,14579,14380,1637,0,14644,14336,1588,0,14709,14250,1543,0,14774,14165,1486,0,14839,14083,1439,0,14904,14002,1382,0,14969,13924,1329,0,15034,13848,1274,0,15099,13774,1220,0,15164,13703,1167,0,15229,13635,1115,0,15294,13569,1064,0,15360,15360,1,0,0,15360,1,0,0,15360,1,0,0,15360,1,0,0,15359,1,0,0,15359,1,0,0,15359,1,0,0,15359,1,0,0,15359,1,0,0,15359,2,0,0,15359,3,0,0,15359,6,0,0,15359,11,0,0,15359,22,0,0,15359,44,0,0,15359,88,0,0,15359,168,0,0,15358,310,0,0,15358,540,0,104,15354,788,0,3480,15342,481,0,5603,15334,393,0,6950,15326,436,0,7880,15317,566,0,8598,15305,762,0,9267,15288,962,0,9708,15272,912,0,10233,15262,984,0,10541,15250,1161,0,10889,15235,1321,0,11271,15216,1329,0,11488,15195,1468,0,11726,15171,1595,0,11986,15142,1632,0,12268,15114,1754,0,12430,15086,1806,0,12592,15056,1897,0,12765,15022,1956,0,12949,14985,2014,0,13144,14948,2045,0,13330,14910,2070,0,13437,14869,2074,0,13550,14827,2086,0,13667,14785,2083,0,13789,14741,2086,0,13914,14697,2079,0,14043,14652,2067,0,14173,14607,2058,0,14303,14561,2027,0,14384,14516,1986,0,14449,14470,1940,0,14514,14425,1887,0,14579,14381,1841,0,14644,14337,1782,0,14709,14253,1721,0,14774,14169,1663,0,14839,14086,1597,0,14904,14006,1541,0,14969,13928,1474,0,15034,13852,1417,0,15099,13778,1352,0,15164,13708,1294,0,15229,13639,1233,0,15294,13574,1177,0,15360,15360,2,0,0,15360,2,0,0,15360,2,0,0,15360,2,0,0,15359,2,0,0,15359,2,0,0,15359,2,0,0,15359,2,0,0,15359,3,0,0,15359,4,0,0,15359,6,0,0,15359,10,0,0,15359,18,0,0,15359,33,0,0,15359,63,0,0,15359,120,0,0,15359,223,0,0,15358,399,0,0,15357,673,0,1907,15353,867,0,4792,15341,510,0,6368,15334,472,0,7437,15326,536,0,8291,15318,711,0,8916,15306,944,0,9455,15290,1136,0,9924,15270,1045,0,10356,15260,1181,0,10671,15249,1403,0,11027,15233,1529,0,11343,15215,1574,0,11562,15194,1740,0,11802,15170,1844,0,12062,15142,1933,0,12315,15113,2049,0,12466,15084,2078,0,12627,15054,2133,0,12798,15021,2155,0,12979,14985,2192,0,13170,14946,2206,0,13342,14908,2230,0,13447,14868,2237,0,13558,14827,2242,0,13673,14784,2243,0,13793,14741,2235,0,13916,14697,2231,0,14043,14651,2213,0,14173,14607,2192,0,14303,14561,2174,0,14384,14516,2146,0,14449,14471,2120,0,14514,14426,2090,0,14579,14382,2055,0,14644,14339,2003,0,14709,14256,1930,0,14774,14172,1862,0,14839,14090,1789,0,14904,14010,1713,0,14969,13932,1647,0,15034,13856,1571,0,15099,13783,1506,0,15164,13712,1431,0,15229,13645,1370,0,15294,13579,1298,0,15360,15360,4,0,0,15360,4,0,0,15360,4,0,0,15360,4,0,0,15359,5,0,0,15359,5,0,0,15359,5,0,0,15359,5,0,0,15359,6,0,0,15359,8,0,0,15359,11,0,0,15359,17,0,0,15359,28,0,0,15359,50,0,0,15359,90,0,0,15359,165,0,0,15359,295,0,0,15358,513,0,232,15357,833,0,3683,15350,856,0,5672,15341,580,0,6967,15334,575,0,7862,15326,669,0,8564,15319,894,0,9232,15307,1169,0,9649,15290,1303,0,10142,15270,1254,0,10476,15259,1450,0,10800,15247,1685,0,11163,15231,1740,0,11414,15213,1873,0,11635,15193,2060,0,11875,15168,2090,0,12135,15142,2167,0,12351,15112,2218,0,12501,15082,2266,0,12661,15052,2311,0,12830,15019,2343,0,13009,14983,2375,0,13198,14945,2400,0,13354,14907,2411,0,13458,14867,2429,0,13566,14826,2424,0,13680,14783,2424,0,13797,14740,2413,0,13919,14696,2398,0,14045,14651,2382,0,14173,14606,2356,0,14303,14562,2328,0,14384,14517,2299,0,14449,14472,2262,0,14514,14427,2229,0,14579,14383,2189,0,14644,14340,2149,0,14709,14259,2109,0,14774,14175,2068,0,14839,14094,2006,0,14904,14014,1923,0,14969,13937,1840,0,15034,13861,1756,0,15099,13789,1677,0,15164,13718,1594,0,15229,13650,1522,0,15294,13584,1442,0,15360,15360,9,0,0,15360,9,0,0,15360,9,0,0,15359,9,0,0,15359,9,0,0,15359,10,0,0,15359,10,0,0,15359,11,0,0,15359,12,0,0,15359,15,0,0,15359,20,0,0,15359,28,0,0,15359,44,0,0,15359,74,0,0,15359,128,0,0,15359,225,0,0,15359,390,0,0,15358,657,0,2113,15356,1020,0,4844,15347,821,0,6365,15340,645,0,7413,15334,707,0,8259,15327,847,0,8854,15319,1125,0,9404,15308,1430,0,9845,15290,1434,0,10300,15271,1510,0,10595,15258,1774,0,10928,15245,2004,0,11280,15229,2048,0,11484,15212,2155,0,11707,15192,2244,0,11948,15168,2286,0,12208,15141,2380,0,12387,15111,2415,0,12536,15080,2483,0,12694,15050,2516,0,12862,15018,2567,0,13039,14982,2585,0,13225,14944,2622,0,13366,14905,2632,0,13469,14866,2639,0,13575,14825,2640,0,13687,14782,2630,0,13803,14739,2621,0,13923,14696,2600,0,14046,14651,2571,0,14173,14606,2546,0,14303,14562,2509,0,14384,14517,2471,0,14449,14472,2428,0,14514,14428,2387,0,14579,14385,2339,0,14644,14341,2298,0,14709,14263,2244,0,14774,14180,2200,0,14839,14098,2148,0,14904,14019,2100,0,14969,13942,2055,0,15034,13867,1959,0,15099,13794,1878,0,15164,13724,1777,0,15229,13656,1700,0,15294,13591,1606,0,15360,15360,18,0,0,15360,18,0,0,15360,18,0,0,15360,18,0,0,15359,18,0,0,15359,19,0,0,15359,20,0,0,15359,21,0,0,15359,23,0,0,15359,27,0,0,15359,34,0,0,15359,47,0,0,15359,69,0,0,15359,110,0,0,15359,182,0,0,15359,306,0,0,15359,513,0,266,15358,838,0,3688,15356,1229,0,5643,15346,861,0,6914,15339,784,0,7801,15334,878,0,8508,15327,1078,0,9157,15319,1414,0,9581,15308,1725,0,10046,15291,1671,0,10411,15273,1863,0,10715,15256,2103,0,11055,15243,2199,0,11347,15227,2251,0,11553,15210,2381,0,11777,15190,2442,0,12019,15167,2533,0,12279,15140,2616,0,12422,15111,2667,0,12570,15079,2740,0,12728,15048,2781,0,12894,15016,2826,0,13069,14980,2850,0,13253,14943,2872,0,13379,14904,2895,0,13480,14864,2890,0,13585,14824,2893,0,13695,14782,2879,0,13809,14738,2853,0,13927,14695,2832,0,14049,14651,2799,0,14175,14607,2759,0,14303,14562,2716,0,14384,14518,2674,0,14449,14473,2614,0,14514,14429,2573,0,14579,14386,2510,0,14644,14343,2462,0,14709,14267,2405,0,14774,14184,2342,0,14839,14103,2293,0,14904,14024,2229,0,14969,13948,2182,0,15034,13873,2120,0,15099,13801,2074,0,15164,13730,1985,0,15229,13663,1897,0,15294,13597,1789,0,15360,15360,34,0,0,15360,34,0,0,15360,34,0,0,15359,34,0,0,15359,34,0,0,15359,35,0,0,15359,36,0,0,15359,38,0,0,15359,41,0,0,15359,48,0,0,15359,58,0,0,15359,76,0,0,15359,107,0,0,15359,162,0,0,15359,257,0,0,15359,415,0,0,15358,674,0,2055,15358,1066,0,4765,15355,1437,0,6311,15345,998,0,7357,15339,970,0,8208,15333,1097,0,8774,15327,1375,0,9344,15320,1770,0,9762,15308,2038,0,10244,15291,1998,0,10522,15274,2165,0,10834,15255,2327,0,11181,15240,2385,0,11413,15225,2506,0,11621,15208,2641,0,11847,15188,2702,0,12090,15165,2816,0,12319,15138,2884,0,12457,15110,2975,0,12605,15078,3025,0,12761,15045,3084,0,12925,15013,3099,0,13099,14979,3119,0,13280,14942,3128,0,13391,14903,3132,0,13491,14862,3131,0,13595,14822,3124,0,13703,14781,3118,0,13815,14738,3104,0,13932,14694,3084,0,14052,14651,3055,0,14176,14607,3015,0,14303,14562,2947,0,14384,14518,2906,0,14449,14474,2836,0,14514,14431,2778,0,14579,14388,2715,0,14644,14345,2642,0,14709,14271,2584,0,14774,14189,2514,0,14839,14108,2450,0,14904,14030,2386,0,14969,13953,2319,0,15034,13879,2260,0,15099,13807,2194,0,15164,13737,2141,0,15229,13669,2077,0,15294,13605,2011,0,15360,15360,60,0,0,15360,60,0,0,15360,60,0,0,15359,61,0,0,15359,61,0,0,15359,62,0,0,15359,64,0,0,15359,67,0,0,15359,72,0,0,15359,81,0,0,15359,96,0,0,15359,121,0,0,15359,165,0,0,15359,238,0,0,15359,361,0,0,15359,563,0,199,15358,884,0,3540,15357,1351,0,5540,15353,1581,0,6810,15344,1121,0,7711,15339,1202,0,8437,15333,1378,0,9053,15327,1754,0,9508,15319,2124,0,9948,15307,2195,0,10347,15292,2248,0,10634,15275,2426,0,10954,15255,2602,0,11285,15238,2656,0,11479,15223,2816,0,11689,15206,2950,0,11916,15186,3034,0,12159,15163,3116,0,12353,15137,3153,0,12492,15108,3200,0,12638,15076,3224,0,12793,15044,3262,0,12957,15011,3282,0,13128,14977,3293,0,13308,14940,3307,0,13404,14901,3305,0,13503,14861,3305,0,13605,14821,3297,0,13712,14780,3281,0,13823,14737,3262,0,13937,14694,3244,0,14056,14650,3207,0,14179,14607,3187,0,14304,14563,3150,0,14384,14519,3118,0,14449,14475,3081,0,14514,14432,3012,0,14579,14389,2939,0,14644,14347,2863,0,14709,14275,2782,0,14774,14194,2710,0,14839,14114,2626,0,14904,14036,2558,0,14969,13960,2480,0,15034,13886,2412,0,15099,13814,2339,0,15164,13745,2275,0,15229,13677,2206,0,15294,13613,2148,0,15360,15360,104,0,0,15360,104,0,0,15360,104,0,0,15359,104,0,0,15359,105,0,0,15359,106,0,0,15359,109,0,0,15359,114,0,0,15359,121,0,0,15359,134,0,0,15359,156,0,0,15359,191,0,0,15359,250,0,0,15359,348,0,0,15359,507,0,0,15359,763,0,1673,15358,1158,0,4592,15357,1704,0,6219,15350,1608,0,7277,15343,1397,0,8100,15338,1489,0,8682,15333,1772,0,9280,15327,2141,0,9676,15319,2380,0,10137,15306,2381,0,10451,15292,2522,0,10746,15276,2758,0,11073,15256,2909,0,11348,15236,3001,0,11544,15221,3134,0,11756,15203,3185,0,11984,15184,3260,0,12228,15161,3311,0,12388,15135,3364,0,12526,15107,3408,0,12672,15075,3442,0,12826,15042,3467,0,12988,15008,3498,0,13158,14974,3507,0,13324,14938,3516,0,13417,14900,3515,0,13514,14860,3504,0,13616,14819,3491,0,13721,14778,3477,0,13830,14736,3442,0,13943,14694,3423,0,14061,14650,3384,0,14182,14607,3349,0,14306,14564,3309,0,14384,14520,3266,0,14449,14476,3224,0,14514,14434,3180,0,14579,14391,3133,0,14644,14349,3090,0,14709,14280,3013,0,14774,14200,2927,0,14839,14120,2836,0,14904,14043,2748,0,14969,13967,2665,0,15034,13893,2579,0,15099,13822,2504,0,15164,13752,2420,0,15229,13686,2352,0,15294,13620,2275,0,15360,15360,174,0,0,15360,174,0,0,15360,174,0,0,15359,174,0,0,15359,175,0,0,15359,177,0,0,15359,181,0,0,15359,188,0,0,15359,199,0,0,15359,218,0,0,15359,248,0,0,15359,297,0,0,15359,376,0,0,15359,504,0,0,15359,710,0,92,15358,1031,0,3289,15358,1515,0,5387,15356,2090,0,6671,15348,1807,0,7601,15343,1728,0,8357,15338,1871,0,8940,15333,2167,0,9432,15327,2442,0,9850,15318,2673,0,10285,15305,2673,0,10556,15292,2895,0,10859,15277,3112,0,11194,15256,3163,0,11411,15235,3257,0,11610,15218,3352,0,11823,15201,3413,0,12052,15181,3498,0,12292,15158,3539,0,12422,15133,3616,0,12560,15105,3656,0,12706,15074,3700,0,12859,15041,3727,0,13020,15006,3746,0,13188,14971,3756,0,13338,14936,3756,0,13430,14898,3753,0,13526,14859,3746,0,13626,14818,3715,0,13730,14777,3698,0,13838,14736,3661,0,13950,14693,3625,0,14066,14650,3583,0,14185,14607,3536,0,14308,14564,3489,0,14385,14521,3439,0,14449,14478,3385,0,14514,14435,3336,0,14579,14393,3279,0,14644,14352,3229,0,14709,14286,3174,0,14774,14205,3121,0,14839,14126,3070,0,14904,14049,2967,0,14969,13974,2872,0,15034,13901,2774,0,15099,13830,2685,0,15164,13761,2595,0,15229,13694,2511,0,15294,13630,2429,0,15360,15360,284,0,0,15360,284,0,0,15360,284,0,0,15359,284,0,0,15359,286,0,0,15359,289,0,0,15359,294,0,0,15359,304,0,0,15359,320,0,0,15359,346,0,0,15359,388,0,0,15359,455,0,0,15359,560,0,0,15359,728,0,0,15359,989,0,1141,15358,1391,0,4357,15358,1980,0,6061,15356,2338,0,7181,15347,2073,0,7958,15342,2081,0,8583,15337,2239,0,9212,15333,2498,0,9590,15327,2818,0,10027,15317,2991,0,10383,15305,3068,0,10663,15293,3211,0,10973,15277,3343,0,11289,15257,3400,0,11474,15235,3516,0,11675,15215,3600,0,11890,15198,3689,0,12120,15179,3782,0,12326,15156,3839,0,12457,15130,3897,0,12594,15103,3956,0,12739,15072,3985,0,12891,15039,4025,0,13051,15004,4037,0,13218,14969,4049,0,13352,14934,4050,0,13444,14896,4030,0,13539,14858,4018,0,13638,14817,3987,0,13740,14776,3950,0,13847,14735,3909,0,13957,14693,3860,0,14071,14650,3810,0,14189,14607,3754,0,14311,14564,3693,0,14386,14522,3638,0,14449,14479,3571,0,14514,14437,3512,0,14579,14395,3449,0,14644,14354,3383,0,14709,14291,3325,0,14774,14211,3260,0,14839,14134,3203,0,14904,14056,3144,0,14969,13982,3087,0,15034,13909,2996,0,15099,13838,2888,0,15164,13770,2790,0,15229,13703,2689,0,15294,13639,2602,0,15360,15360,452,0,0,15360,452,0,0,15360,452,0,0,15359,453,0,0,15359,455,0,0,15359,459,0,0,15359,467,0,0,15359,481,0,0,15359,504,0,0,15359,540,0,0,15359,597,0,0,15359,686,0,0,15359,826,0,0,15359,1043,0,14,15359,1375,0,2897,15358,1873,0,5201,15357,2314,0,6508,15354,2598,0,7477,15346,2329,0,8269,15341,2378,0,8823,15337,2603,0,9356,15333,2921,0,9753,15326,3174,0,10209,15315,3210,0,10483,15305,3320,0,10771,15293,3481,0,11088,15277,3603,0,11349,15257,3695,0,11537,15236,3842,0,11740,15212,3909,0,11957,15195,4031,0,12188,15175,4102,0,12361,15153,4147,0,12491,15128,4169,0,12628,15101,4204,0,12772,15070,4219,0,12924,15038,4235,0,13083,15003,4242,0,13249,14966,4241,0,13367,14931,4238,0,13457,14895,4231,0,13551,14856,4212,0,13649,14816,4196,0,13750,14775,4169,0,13856,14733,4146,0,13965,14692,4115,0,14077,14650,4065,0,14194,14608,4006,0,14314,14565,3930,0,14386,14523,3859,0,14450,14481,3789,0,14514,14439,3710,0,14579,14398,3639,0,14644,14357,3564,0,14709,14298,3489,0,14774,14218,3422,0,14839,14141,3350,0,14904,14065,3286,0,14969,13990,3218,0,15034,13918,3158,0,15099,13847,3096,0,15164,13779,3006,0,15229,13713,2893,0,15294,13649,2789,0,15360,15360,705,0,0,15360,705,0,0,15360,705,0,0,15359,706,0,0,15359,709,0,0,15359,715,0,0,15359,727,0,0,15359,746,0,0,15359,777,0,0,15359,827,0,0,15359,904,0,0,15359,1023,0,0,15359,1205,0,0,15359,1484,0,613,15359,1902,0,4084,15358,2282,0,5795,15357,2702,0,6982,15352,2794,0,7805,15345,2615,0,8479,15341,2787,0,9077,15337,3072,0,9504,15332,3266,0,9920,15325,3450,0,10317,15314,3475,0,10584,15304,3632,0,10880,15292,3825,0,11204,15275,3909,0,11410,15257,4074,0,11600,15236,4158,0,11805,15211,4203,0,12023,15192,4264,0,12255,15172,4306,0,12395,15150,4356,0,12525,15125,4383,0,12662,15098,4411,0,12805,15068,4428,0,12956,15035,4439,0,13114,15001,4444,0,13279,14965,4447,0,13381,14927,4428,0,13471,14892,4422,0,13564,14854,4393,0,13661,14815,4375,0,13761,14774,4341,0,13865,14732,4306,0,13973,14692,4274,0,14084,14650,4231,0,14199,14609,4190,0,14318,14566,4151,0,14388,14524,4105,0,14450,14483,4027,0,14514,14441,3942,0,14579,14400,3851,0,14644,14360,3769,0,14709,14304,3684,0,14774,14225,3600,0,14839,14148,3521,0,14904,14073,3440,0,14969,13999,3369,0,15034,13927,3295,0,15099,13858,3228,0,15164,13789,3161,0,15229,13724,3099,0,15294,13660,3002,0,15360,15360,1080,0,0,15360,1080,0,0,15360,1080,0,0,15359,1081,0,0,15359,1085,0,0,15359,1094,0,0,15359,1109,0,0,15359,1136,0,0,15359,1178,0,0,15359,1245,0,0,15359,1348,0,0,15359,1505,0,0,15359,1742,0,0,15359,2072,0,2274,15358,2333,0,4877,15358,2710,0,6332,15357,3134,0,7345,15350,3077,0,8164,15345,3075,0,8703,15341,3193,0,9279,15337,3375,0,9657,15332,3606,0,10093,15324,3769,0,10413,15313,3816,0,10687,15304,4042,0,10990,15292,4167,0,11292,15275,4214,0,11471,15257,4307,0,11664,15235,4372,0,11870,15211,4444,0,12090,15189,4503,0,12305,15168,4548,0,12429,15146,4594,0,12559,15122,4632,0,12695,15095,4655,0,12839,15065,4675,0,12989,15033,4688,0,13146,14998,4678,0,13310,14963,4681,0,13396,14925,4654,0,13485,14890,4644,0,13577,14852,4606,0,13672,14814,4577,0,13772,14773,4541,0,13874,14732,4495,0,13981,14691,4449,0,14091,14650,4405,0,14205,14609,4354,0,14322,14567,4300,0,14389,14525,4252,0,14451,14484,4199,0,14515,14444,4146,0,14579,14403,4099,0,14644,14363,3994,0,14709,14311,3902,0,14774,14233,3803,0,14839,14156,3713,0,14904,14082,3622,0,14969,14009,3536,0,15034,13937,3454,0,15099,13868,3375,0,15164,13800,3299,0,15229,13735,3228,0,15294,13671,3160,0,15360,15360,1624,0,0,15360,1624,0,0,15360,1624,0,0,15359,1626,0,0,15359,1632,0,0,15359,1643,0,0,15359,1664,0,0,15359,1700,0,0,15359,1757,0,0,15359,1847,0,0,15359,1983,0,0,15359,2117,0,0,15359,2269,0,209,15359,2493,0,3538,15358,2819,0,5514,15358,3174,0,6758,15356,3445,0,7646,15349,3326,0,8373,15344,3381,0,8940,15340,3532,0,9419,15336,3763,0,9816,15331,4031,0,10255,15322,4110,0,10510,15313,4189,0,10792,15303,4318,0,11101,15290,4407,0,11351,15274,4476,0,11532,15256,4580,0,11727,15235,4646,0,11935,15211,4735,0,12156,15186,4791,0,12339,15165,4849,0,12463,15143,4894,0,12593,15118,4926,0,12729,15092,4955,0,12872,15062,4962,0,13022,15031,4973,0,13178,14997,4962,0,13326,14961,4953,0,13411,14924,4921,0,13498,14887,4896,0,13590,14850,4858,0,13685,14812,4814,0,13783,14772,4763,0,13884,14732,4714,0,13990,14691,4658,0,14098,14650,4596,0,14211,14609,4541,0,14326,14569,4479,0,14391,14527,4414,0,14452,14486,4358,0,14515,14446,4295,0,14579,14406,4234,0,14644,14366,4178,0,14709,14318,4119,0,14774,14242,4037,0,14839,14166,3925,0,14904,14091,3827,0,14969,14019,3723,0,15034,13948,3634,0,15099,13879,3538,0,15164,13812,3457,0,15229,13746,3370,0,15294,13683,3297,0,15360,15360,2226,0,0,15360,2226,0,0,15360,2226,0,0,15359,2227,0,0,15359,2231,0,0,15359,2239,0,0,15359,2253,0,0,15359,2277,0,0,15359,2315,0,0,15359,2374,0,0,15359,2463,0,0,15359,2595,0,0,15359,2788,0,1386,15359,3070,0,4466,15358,3271,0,6148,15358,3547,0,7208,15355,3819,0,7978,15348,3662,0,8582,15343,3766,0,9191,15340,3962,0,9564,15336,4177,0,9981,15330,4325,0,10346,15321,4357,0,10609,15312,4473,0,10898,15302,4617,0,11214,15288,4694,0,11410,15274,4814,0,11594,15256,4908,0,11791,15235,4995,0,12001,15210,5069,0,12223,15185,5134,0,12373,15161,5158,0,12497,15139,5184,0,12627,15114,5197,0,12763,15088,5210,0,12906,15059,5215,0,13054,15028,5212,0,13210,14994,5206,0,13341,14959,5193,0,13425,14922,5177,0,13513,14884,5155,0,13603,14847,5129,0,13697,14810,5091,0,13794,14771,5026,0,13895,14731,4956,0,13999,14691,4895,0,14106,14650,4824,0,14217,14610,4749,0,14332,14570,4680,0,14393,14529,4607,0,14453,14489,4532,0,14516,14448,4464,0,14579,14409,4392,0,14644,14370,4322,0,14709,14327,4261,0,14774,14250,4192,0,14839,14176,4135,0,14904,14102,4050,0,14969,14029,3940,0,15034,13960,3830,0,15099,13890,3725,0,15164,13824,3631,0,15229,13759,3534,0,15294,13696,3452,0,15360,15360,2777,0,0,15360,2777,0,0,15360,2777,0,0,15359,2779,0,0,15359,2784,0,0,15359,2794,0,0,15359,2813,0,0,15359,2844,0,0,15359,2895,0,0,15359,2971,0,0,15359,3079,0,0,15359,3163,0,17,15359,3286,0,2982,15358,3461,0,5230,15358,3707,0,6529,15357,4035,0,7483,15353,4162,0,8265,15347,4114,0,8805,15342,4170,0,9336,15339,4303,0,9716,15335,4490,0,10151,15329,4640,0,10439,15320,4684,0,10710,15311,4835,0,11007,15301,4983,0,11296,15287,5070,0,11470,15273,5167,0,11657,15254,5208,0,11856,15234,5268,0,12067,15209,5299,0,12289,15183,5343,0,12407,15157,5367,0,12531,15135,5395,0,12661,15110,5409,0,12797,15084,5412,0,12939,15055,5418,0,13087,15024,5404,0,13242,14992,5400,0,13357,14957,5376,0,13440,14920,5355,0,13527,14883,5330,0,13617,14845,5294,0,13710,14808,5258,0,13806,14770,5224,0,13905,14730,5182,0,14008,14691,5141,0,14114,14651,5078,0,14224,14610,4994,0,14336,14571,4905,0,14395,14531,4819,0,14455,14491,4738,0,14517,14451,4648,0,14580,14412,4574,0,14644,14374,4490,0,14709,14335,4415,0,14774,14259,4342,0,14839,14185,4267,0,14904,14113,4204,0,14969,14041,4135,0,15034,13971,4059,0,15099,13903,3938,0,15164,13837,3827,0,15229,13772,3721,0,15294,13709,3622,0,15360,15360,3309,0,0,15360,3309,0,0,15360,3309,0,0,15359,3310,0,0,15359,3313,0,0,15359,3320,0,0,15359,3332,0,0,15359,3353,0,0,15359,3385,0,0,15359,3435,0,0,15359,3509,0,0,15359,3616,0,548,15359,3769,0,4049,15358,3985,0,5785,15358,4190,0,6971,15357,4382,0,7790,15351,4396,0,8461,15346,4397,0,9042,15342,4517,0,9474,15339,4680,0,9873,15334,4883,0,10283,15327,5005,0,10535,15319,5107,0,10813,15310,5207,0,11117,15299,5272,0,11354,15285,5325,0,11531,15271,5408,0,11720,15253,5452,0,11921,15233,5520,0,12133,15209,5556,0,12323,15183,5598,0,12441,15155,5624,0,12565,15130,5642,0,12695,15106,5655,0,12831,15080,5655,0,12973,15051,5657,0,13121,15021,5632,0,13274,14989,5624,0,13373,14954,5595,0,13456,14918,5561,0,13541,14881,5525,0,13630,14843,5486,0,13722,14806,5441,0,13818,14769,5394,0,13916,14730,5344,0,14018,14691,5297,0,14123,14652,5244,0,14232,14611,5192,0,14339,14572,5144,0,14397,14533,5060,0,14457,14494,4964,0,14518,14455,4868,0,14580,14416,4771,0,14644,14378,4683,0,14709,14340,4590,0,14774,14270,4510,0,14839,14195,4424,0,14904,14124,4350,0,14969,14053,4272,0,15034,13984,4205,0,15099,13916,4134,0,15164,13850,4051,0,15229,13786,3928,0,15294,13723,3815,0,15360,15360,3839,0,0,15360,3839,0,0,15360,3839,0,0,15359,3841,0,0,15359,3845,0,0,15359,3854,0,0,15359,3869,0,0,15359,3896,0,0,15359,3938,0,0,15359,4001,0,0,15359,4094,0,0,15359,4162,0,2112,15359,4258,0,4793,15358,4390,0,6300,15358,4571,0,7321,15356,4790,0,8126,15350,4758,0,8671,15345,4813,0,9254,15342,4964,0,9619,15338,5141,0,10036,15333,5246,0,10373,15325,5295,0,10633,15318,5382,0,10918,15309,5486,0,11228,15297,5543,0,11413,15284,5625,0,11592,15269,5698,0,11783,15251,5755,0,11986,15231,5810,0,12200,15208,5861,0,12357,15182,5895,0,12475,15153,5922,0,12600,15126,5942,0,12730,15101,5945,0,12866,15076,5943,0,13007,15047,5934,0,13154,15017,5907,0,13307,14986,5880,0,13389,14951,5842,0,13471,14916,5804,0,13556,14880,5755,0,13644,14841,5701,0,13736,14804,5648,0,13830,14767,5593,0,13928,14730,5531,0,14028,14691,5470,0,14132,14653,5412,0,14239,14613,5349,0,14343,14574,5289,0,14400,14535,5230,0,14458,14497,5172,0,14519,14458,5108,0,14581,14420,5e3,0,14645,14382,4893,0,14709,14345,4794,0,14774,14281,4692,0,14839,14208,4603,0,14904,14136,4508,0,14969,14067,4430,0,15034,13997,4342,0,15099,13930,4271,0,15164,13865,4196,0,15229,13801,4129,0,15294,13739,4032,0,15360,15360,4329,0,0,15360,4329,0,0,15360,4329,0,0,15359,4330,0,0,15359,4333,0,0,15359,4338,0,0,15359,4348,0,0,15359,4365,0,0,15359,4392,0,0,15359,4432,0,0,15359,4490,0,90,15359,4574,0,3342,15359,4692,0,5427,15358,4854,0,6696,15357,5069,0,7603,15356,5211,0,8342,15348,5167,0,8895,15345,5234,0,9386,15342,5329,0,9770,15338,5448,0,10205,15332,5553,0,10465,15324,5611,0,10733,15316,5710,0,11026,15307,5820,0,11303,15296,5894,0,11473,15282,5986,0,11655,15267,6050,0,11848,15249,6128,0,12052,15229,6158,0,12268,15206,6184,0,12391,15180,6203,0,12510,15152,6209,0,12635,15123,6220,0,12765,15096,6214,0,12900,15071,6214,0,13041,15043,6197,0,13188,15013,6183,0,13326,14982,6165,0,13405,14948,6132,0,13486,14914,6075,0,13571,14878,6022,0,13659,14841,5956,0,13749,14803,5885,0,13843,14765,5816,0,13939,14729,5745,0,14039,14691,5671,0,14142,14654,5600,0,14248,14615,5525,0,14346,14576,5458,0,14403,14537,5385,0,14461,14500,5318,0,14520,14462,5253,0,14582,14424,5188,0,14645,14387,5127,0,14709,14349,5015,0,14774,14292,4905,0,14839,14220,4795,0,14904,14149,4696,0,14969,14079,4597,0,15034,14012,4506,0,15099,13945,4421,0,15164,13880,4336,0,15229,13817,4262,0,15294,13755,4187,0,15360,15360,4817,0,0,15360,4817,0,0,15360,4817,0,0,15359,4818,0,0,15359,4822,0,0,15359,4828,0,0,15359,4841,0,0,15359,4863,0,0,15359,4896,0,0,15359,4946,0,0,15359,5019,0,892,15359,5121,0,4287,15358,5193,0,6012,15358,5291,0,7153,15357,5419,0,7915,15354,5520,0,8540,15348,5497,0,9134,15344,5573,0,9525,15341,5693,0,9927,15337,5835,0,10310,15330,5921,0,10561,15323,6005,0,10836,15315,6135,0,11136,15305,6182,0,11361,15294,6232,0,11534,15280,6280,0,11718,15265,6316,0,11913,15248,6355,0,12119,15228,6381,0,12312,15204,6401,0,12426,15179,6417,0,12545,15150,6422,0,12670,15121,6430,0,12800,15090,6413,0,12935,15066,6412,0,13076,15038,6390,0,13222,15008,6364,0,13343,14978,6339,0,13421,14945,6308,0,13502,14911,6271,0,13586,14876,6233,0,13673,14839,6193,0,13763,14802,6151,0,13855,14765,6075,0,13951,14728,5989,0,14050,14691,5897,0,14151,14654,5817,0,14256,14617,5730,0,14350,14578,5644,0,14406,14540,5565,0,14463,14503,5484,0,14522,14466,5406,0,14583,14429,5335,0,14646,14392,5261,0,14709,14355,5196,0,14774,14302,5129,0,14839,14233,5019,0,14904,14163,4903,0,14969,14094,4790,0,15034,14027,4691,0,15099,13961,4586,0,15164,13896,4498,0,15229,13833,4407,0,15294,13772,4326,0,15360,15360,5294,0,0,15360,5294,0,0,15359,5294,0,0,15359,5295,0,0,15359,5297,0,0,15359,5302,0,0,15359,5310,0,0,15359,5323,0,0,15359,5344,0,0,15359,5375,0,0,15359,5420,0,2443,15359,5484,0,5062,15358,5571,0,6428,15358,5688,0,7419,15357,5837,0,8224,15352,5880,0,8752,15347,5907,0,9301,15343,5994,0,9670,15340,6147,0,10090,15336,6231,0,10400,15328,6260,0,10659,15322,6328,0,10942,15314,6399,0,11248,15303,6437,0,11420,15292,6498,0,11595,15278,6542,0,11782,15262,6579,0,11979,15245,6616,0,12187,15225,6645,0,12346,15202,6664,0,12461,15177,6673,0,12580,15148,6676,0,12705,15119,6675,0,12835,15087,6657,0,12971,15060,6637,0,13111,15033,6612,0,13257,15004,6580,0,13359,14974,6544,0,13438,14942,6499,0,13518,14908,6454,0,13602,14874,6409,0,13688,14838,6360,0,13777,14801,6307,0,13869,14764,6254,0,13963,14727,6205,0,14061,14691,6153,0,14162,14655,6057,0,14265,14619,5958,0,14354,14582,5862,0,14409,14543,5762,0,14466,14507,5674,0,14524,14470,5582,0,14584,14434,5497,0,14646,14398,5417,0,14710,14362,5339,0,14774,14316,5265,0,14839,14246,5195,0,14904,14178,5128,0,14969,14110,5013,0,15034,14042,4889,0,15099,13977,4780,0,15164,13914,4675,0,15229,13851,4573,0,15294,13790,4482,0,15360,15360,5726,0,0,15360,5726,0,0,15360,5726,0,0,15359,5727,0,0,15359,5730,0,0,15359,5735,0,0,15359,5745,0,0,15359,5762,0,0,15359,5788,0,0,15359,5826,0,169,15359,5881,0,3590,15359,5958,0,5588,15358,6064,0,6839,15358,6173,0,7708,15356,6258,0,8411,15350,6260,0,8979,15346,6285,0,9434,15343,6352,0,9822,15339,6433,0,10250,15335,6529,0,10493,15327,6561,0,10760,15320,6639,0,11050,15311,6710,0,11313,15301,6762,0,11480,15289,6816,0,11658,15276,6868,0,11847,15260,6904,0,12046,15243,6941,0,12255,15222,6957,0,12381,15200,6978,0,12496,15174,6975,0,12616,15147,6977,0,12741,15116,6954,0,12871,15085,6940,0,13006,15054,6910,0,13146,15027,6867,0,13292,14999,6823,0,13377,14969,6778,0,13454,14938,6726,0,13535,14905,6666,0,13617,14872,6609,0,13703,14837,6546,0,13791,14801,6486,0,13882,14765,6424,0,13976,14728,6361,0,14073,14691,6300,0,14172,14656,6240,0,14275,14620,6179,0,14358,14584,6103,0,14413,14548,5993,0,14469,14511,5883,0,14527,14474,5783,0,14586,14439,5683,0,14647,14403,5590,0,14710,14368,5500,0,14774,14331,5417,0,14839,14260,5335,0,14904,14193,5261,0,14969,14126,5187,0,15034,14060,5120,0,15099,13995,4998,0,15164,13931,4870,0,15229,13869,4764,0,15294,13808,4654,0,15360,15360,6218,0,0,15360,6218,0,0,15360,6219,0,0,15359,6219,0,0,15359,6221,0,0,15359,6224,0,0,15359,6230,0,0,15359,6240,0,0,15359,6256,0,0,15359,6280,0,1143,15359,6313,0,4452,15359,6360,0,6171,15358,6422,0,7239,15357,6505,0,8027,15356,6596,0,8612,15349,6580,0,9219,15345,6634,0,9575,15342,6713,0,9981,15338,6806,0,10338,15333,6888,0,10589,15325,6934,0,10864,15318,7026,0,11160,15309,7078,0,11371,15299,7156,0,11541,15286,7184,0,11722,15273,7213,0,11913,15256,7228,0,12114,15239,7245,0,12306,15218,7252,0,12417,15197,7258,0,12532,15171,7252,0,12652,15145,7250,0,12778,15114,7232,0,12908,15083,7215,0,13043,15051,7194,0,13182,15021,7169,0,13319,14994,7112,0,13394,14965,7049,0,13471,14934,6982,0,13551,14902,6908,0,13633,14869,6840,0,13718,14836,6766,0,13806,14800,6687,0,13896,14765,6614,0,13989,14729,6541,0,14085,14693,6468,0,14183,14657,6396,0,14285,14622,6327,0,14362,14587,6261,0,14416,14552,6194,0,14472,14516,6127,0,14529,14480,6004,0,14588,14444,5894,0,14648,14409,5785,0,14711,14375,5683,0,14774,14341,5586,0,14839,14277,5495,0,14904,14208,5406,0,14969,14143,5326,0,15034,14078,5251,0,15099,14014,5177,0,15164,13950,5098,0,15229,13889,4976,0,15294,13828,4850,0,15360,15360,6588,0,0,15360,6588,0,0,15359,6588,0,0,15359,6589,0,0,15359,6591,0,0,15359,6595,0,0,15359,6602,0,0,15359,6615,0,0,15359,6634,0,0,15359,6662,0,2668,15359,6703,0,5195,15358,6758,0,6536,15358,6833,0,7505,15357,6928,0,8285,15354,7012,0,8830,15348,7002,0,9347,15345,7072,0,9723,15342,7168,0,10147,15338,7219,0,10430,15330,7247,0,10689,15324,7290,0,10971,15316,7336,0,11269,15306,7361,0,11431,15296,7403,0,11604,15283,7422,0,11787,15270,7449,0,11980,15253,7463,0,12183,15236,7474,0,12342,15215,7480,0,12453,15193,7476,0,12569,15169,7469,0,12689,15141,7451,0,12814,15112,7431,0,12944,15081,7409,0,13079,15048,7378,0,13219,15016,7341,0,13337,14988,7304,0,13412,14960,7265,0,13489,14930,7223,0,13568,14899,7179,0,13650,14867,7098,0,13734,14834,7012,0,13821,14800,6921,0,13910,14765,6831,0,14002,14730,6743,0,14097,14695,6659,0,14195,14659,6576,0,14295,14624,6492,0,14367,14590,6416,0,14420,14556,6342,0,14475,14521,6268,0,14532,14485,6203,0,14590,14451,6125,0,14650,14416,6009,0,14711,14381,5886,0,14775,14348,5779,0,14839,14294,5673,0,14904,14227,5573,0,14969,14160,5486,0,15034,14096,5393,0,15099,14034,5315,0,15164,13971,5238,0,15229,13910,5164,0,15294,13850,5076,0,15360,15360,7066,0,0,15360,7066,0,0,15360,7066,0,0,15359,7067,0,0,15359,7069,0,0,15359,7074,0,0,15359,7083,0,0,15359,7098,0,0,15359,7121,0,207,15359,7155,0,3756,15359,7185,0,5715,15358,7218,0,6962,15358,7262,0,7803,15357,7317,0,8476,15352,7337,0,9062,15347,7352,0,9484,15344,7392,0,9878,15341,7452,0,10280,15336,7506,0,10525,15329,7529,0,10792,15323,7582,0,11081,15314,7623,0,11327,15304,7656,0,11493,15293,7688,0,11668,15280,7715,0,11853,15266,7732,0,12049,15250,7746,0,12253,15232,7748,0,12377,15212,7748,0,12489,15188,7729,0,12605,15166,7724,0,12726,15137,7696,0,12852,15109,7661,0,12982,15078,7629,0,13116,15046,7589,0,13256,15013,7543,0,13355,14982,7495,0,13430,14955,7445,0,13506,14925,7390,0,13585,14896,7339,0,13666,14864,7283,0,13750,14832,7230,0,13836,14800,7176,0,13925,14766,7078,0,14016,14731,6974,0,14110,14697,6873,0,14207,14662,6776,0,14306,14626,6681,0,14372,14593,6591,0,14425,14560,6505,0,14479,14526,6422,0,14535,14492,6343,0,14592,14457,6270,0,14652,14423,6197,0,14713,14389,6123,0,14775,14356,5991,0,14839,14311,5876,0,14904,14246,5764,0,14969,14181,5658,0,15034,14116,5559,0,15099,14054,5469,0,15164,13993,5379,0,15229,13932,5299,0,15294,13873,5223,0,15360,15360,7423,0,0,15360,7423,0,0,15360,7423,0,0,15359,7424,0,0,15359,7425,0,0,15359,7428,0,0,15359,7434,0,0,15359,7443,0,0,15359,7456,0,1249,15359,7477,0,4566,15359,7505,0,6248,15358,7544,0,7309,15358,7595,0,8134,15356,7656,0,8684,15350,7660,0,9263,15346,7681,0,9628,15343,7732,0,10041,15340,7804,0,10370,15335,7853,0,10623,15326,7876,0,10898,15321,7941,0,11194,15311,7967,0,11387,15302,8016,0,11555,15290,8035,0,11734,15277,8062,0,11921,15262,8072,0,12119,15246,8079,0,12306,15228,8078,0,12414,15208,8067,0,12526,15184,8039,0,12643,15161,8015,0,12764,15134,7979,0,12890,15106,7933,0,13020,15076,7888,0,13154,15044,7833,0,13293,15010,7773,0,13374,14977,7711,0,13448,14949,7653,0,13524,14921,7585,0,13602,14892,7520,0,13683,14861,7453,0,13766,14831,7390,0,13852,14799,7325,0,13940,14767,7262,0,14030,14733,7201,0,14123,14699,7116,0,14219,14666,7004,0,14317,14631,6893,0,14377,14597,6788,0,14429,14564,6691,0,14483,14531,6593,0,14538,14498,6505,0,14595,14465,6417,0,14653,14431,6339,0,14714,14398,6261,0,14776,14365,6190,0,14840,14329,6103,0,14904,14266,5975,0,14969,14202,5854,0,15034,14139,5748,0,15099,14075,5638,0,15164,14015,5543,0,15229,13956,5450,0,15294,13896,5364,0,15360,15360,7814,0,0,15360,7814,0,0,15359,7815,0,0,15359,7815,0,0,15359,7817,0,0,15359,7820,0,0,15359,7827,0,0,15359,7837,0,0,15359,7854,0,2768,15359,7877,0,5270,15359,7911,0,6628,15358,7956,0,7586,15357,8014,0,8344,15356,8079,0,8909,15349,8069,0,9396,15346,8110,0,9780,15342,8168,0,10212,15338,8213,0,10464,15332,8233,0,10725,15325,8256,0,11008,15319,8286,0,11287,15308,8296,0,11449,15299,8320,0,11620,15287,8329,0,11801,15273,8334,0,11991,15258,8338,0,12190,15241,8334,0,12343,15223,8330,0,12451,15202,8312,0,12564,15181,8299,0,12681,15157,8278,0,12803,15130,8250,0,12929,15101,8218,0,13059,15073,8186,0,13193,15041,8116,0,13322,15008,8042,0,13393,14975,7962,0,13467,14944,7886,0,13542,14916,7807,0,13620,14887,7727,0,13701,14859,7647,0,13783,14829,7571,0,13868,14798,7495,0,13955,14767,7421,0,14045,14735,7349,0,14137,14702,7280,0,14232,14669,7213,0,14329,14636,7134,0,14382,14602,7012,0,14434,14569,6896,0,14487,14537,6789,0,14541,14505,6684,0,14598,14472,6588,0,14656,14440,6494,0,14715,14407,6408,0,14777,14375,6328,0,14840,14342,6249,0,14904,14285,6179,0,14969,14224,6081,0,15034,14162,5953,0,15099,14100,5834,0,15164,14039,5726,0,15229,13980,5619,0,15294,13922,5526,0,15360,15360,8251,0,0,15360,8251,0,0,15360,8251,0,0,15359,8251,0,0,15359,8252,0,0,15359,8254,0,0,15359,8258,0,0,15359,8264,0,183,15359,8274,0,3839,15359,8288,0,5813,15358,8307,0,7072,15358,8333,0,7896,15357,8366,0,8543,15354,8394,0,9150,15348,8391,0,9537,15345,8417,0,9941,15342,8451,0,10315,15337,8481,0,10563,15330,8500,0,10832,15324,8525,0,11121,15316,8548,0,11347,15305,8560,0,11512,15295,8573,0,11686,15283,8586,0,11869,15268,8584,0,12062,15254,8582,0,12263,15237,8572,0,12380,15218,8561,0,12489,15197,8532,0,12603,15176,8509,0,12720,15152,8479,0,12842,15126,8441,0,12968,15098,8401,0,13098,15070,8361,0,13232,15039,8316,0,13341,15006,8268,0,13412,14973,8221,0,13486,14942,8155,0,13561,14911,8060,0,13639,14884,7963,0,13718,14855,7867,0,13800,14827,7776,0,13884,14798,7686,0,13971,14768,7600,0,14060,14737,7515,0,14151,14705,7435,0,14245,14673,7358,0,14338,14641,7285,0,14388,14608,7215,0,14439,14575,7133,0,14491,14543,7005,0,14545,14512,6890,0,14601,14480,6776,0,14658,14448,6672,0,14717,14417,6575,0,14778,14385,6480,0,14840,14353,6395,0,14904,14307,6314,0,14969,14245,6237,0,15034,14186,6165,0,15099,14126,6056,0,15164,14066,5928,0,15229,14006,5814,0,15294,13949,5703,0,15360,15360,8563,0,0,15360,8563,0,0,15359,8563,0,0,15359,8563,0,0,15359,8565,0,0,15359,8567,0,0,15359,8571,0,0,15359,8579,0,1196,15359,8590,0,4632,15359,8606,0,6312,15358,8628,0,7375,15358,8657,0,8216,15357,8694,0,8760,15352,8704,0,9312,15347,8715,0,9687,15344,8744,0,10110,15341,8784,0,10409,15335,8805,0,10665,15328,8826,0,10942,15321,8852,0,11239,15313,8867,0,11410,15302,8883,0,11577,15291,8887,0,11754,15279,8892,0,11940,15264,8886,0,12135,15248,8871,0,12313,15232,8856,0,12418,15211,8825,0,12528,15191,8791,0,12642,15171,8758,0,12760,15146,8714,0,12882,15121,8664,0,13008,15094,8610,0,13138,15065,8557,0,13272,15036,8504,0,13361,15004,8443,0,13432,14972,8384,0,13505,14940,8325,0,13580,14909,8269,0,13657,14880,8211,0,13737,14852,8116,0,13818,14825,8009,0,13901,14797,7901,0,13987,14769,7802,0,14075,14739,7704,0,14166,14708,7609,0,14259,14678,7521,0,14345,14647,7438,0,14394,14615,7357,0,14444,14583,7281,0,14496,14550,7210,0,14549,14519,7116,0,14604,14489,6991,0,14661,14458,6873,0,14719,14427,6758,0,14779,14396,6657,0,14841,14365,6557,0,14905,14333,6465,0,14969,14270,6377,0,15034,14210,6300,0,15099,14152,6221,0,15164,14094,6154,0,15229,14035,6029,0,15294,13977,5905,0,15360,15360,8954,0,0,15360,8954,0,0,15359,8954,0,0,15359,8954,0,0,15359,8956,0,0,15359,8958,0,0,15359,8963,0,0,15359,8972,0,2740,15359,8984,0,5321,15359,9003,0,6710,15358,9028,0,7666,15357,9061,0,8407,15356,9101,0,8995,15350,9098,0,9451,15346,9111,0,9846,15343,9144,0,10264,15340,9190,0,10507,15333,9199,0,10771,15327,9222,0,11056,15319,9232,0,11312,15310,9237,0,11474,15298,9239,0,11645,15287,9241,0,11824,15274,9237,0,12013,15258,9227,0,12209,15243,9210,0,12351,15226,9190,0,12457,15206,9143,0,12568,15185,9091,0,12683,15164,9043,0,12801,15141,8985,0,12923,15115,8920,0,13050,15089,8853,0,13180,15062,8785,0,13312,15033,8715,0,13381,15003,8642,0,13452,14971,8571,0,13525,14940,8500,0,13600,14908,8431,0,13676,14878,8363,0,13755,14849,8294,0,13836,14823,8231,0,13919,14797,8148,0,14004,14769,8028,0,14091,14741,7915,0,14181,14712,7808,0,14273,14682,7705,0,14351,14652,7608,0,14400,14622,7516,0,14450,14591,7430,0,14501,14559,7348,0,14554,14528,7272,0,14608,14497,7200,0,14664,14467,7096,0,14721,14438,6971,0,14781,14407,6851,0,14842,14377,6739,0,14905,14347,6636,0,14969,14298,6539,0,15034,14238,6448,0,15099,14178,6363,0,15164,14122,6284,0,15229,14065,6208,0,15294,14008,6140,0,15360,15360,9328,0,0,15360,9328,0,0,15359,9328,0,0,15359,9328,0,0,15359,9329,0,0,15359,9331,0,0,15359,9334,0,112,15359,9338,0,3840,15359,9345,0,5889,15359,9356,0,7172,15358,9370,0,7993,15357,9388,0,8617,15355,9408,0,9232,15348,9399,0,9600,15345,9413,0,10015,15342,9431,0,10358,15338,9447,0,10610,15331,9453,0,10883,15324,9463,0,11175,15316,9469,0,11375,15307,9475,0,11540,15294,9468,0,11714,15283,9465,0,11896,15269,9456,0,12087,15252,9436,0,12286,15237,9417,0,12390,15220,9394,0,12498,15199,9363,0,12609,15178,9329,0,12724,15158,9296,0,12843,15135,9257,0,12965,15109,9215,0,13092,15084,9127,0,13222,15058,9045,0,13333,15030,8959,0,13402,15001,8870,0,13473,14970,8783,0,13545,14939,8695,0,13620,14909,8613,0,13696,14878,8534,0,13774,14848,8455,0,13855,14821,8379,0,13937,14796,8306,0,14021,14770,8238,0,14108,14744,8155,0,14197,14716,8030,0,14288,14687,7910,0,14358,14659,7800,0,14406,14629,7696,0,14456,14599,7596,0,14506,14570,7505,0,14558,14539,7417,0,14612,14508,7335,0,14667,14478,7260,0,14724,14449,7187,0,14782,14419,7072,0,14843,14390,6947,0,14905,14361,6829,0,14969,14327,6719,0,15034,14268,6616,0,15099,14210,6522,0,15164,14151,6430,0,15229,14096,6350,0,15294,14041,6273,0,15360,15360,9630,0,0,15360,9630,0,0,15359,9630,0,0,15359,9630,0,0,15359,9631,0,0,15359,9632,0,0,15359,9636,0,995,15359,9641,0,4652,15359,9649,0,6367,15358,9660,0,7443,15358,9676,0,8275,15357,9696,0,8846,15353,9706,0,9369,15348,9704,0,9758,15345,9718,0,10194,15341,9736,0,10457,15334,9739,0,10718,15329,9751,0,10999,15321,9755,0,11281,15312,9756,0,11441,15303,9756,0,11609,15290,9742,0,11786,15278,9730,0,11971,15264,9714,0,12164,15246,9679,0,12326,15231,9656,0,12431,15213,9621,0,12539,15192,9578,0,12651,15171,9532,0,12766,15151,9487,0,12886,15128,9436,0,13009,15104,9385,0,13135,15078,9329,0,13265,15054,9278,0,13355,15027,9224,0,13424,14998,9127,0,13494,14970,9021,0,13566,14939,8918,0,13640,14910,8822,0,13716,14880,8726,0,13794,14850,8633,0,13874,14821,8546,0,13956,14795,8462,0,14039,14771,8382,0,14125,14746,8307,0,14213,14720,8235,0,14303,14692,8144,0,14366,14665,8016,0,14413,14637,7896,0,14462,14609,7786,0,14512,14579,7679,0,14563,14550,7581,0,14616,14520,7489,0,14671,14490,7399,0,14727,14461,7320,0,14785,14432,7245,0,14844,14403,7173,0,14906,14375,7046,0,14970,14346,6924,0,15034,14300,6808,0,15099,14243,6699,0,15164,14186,6601,0,15229,14129,6509,0,15294,14074,6414,0,15360,15360,10001,0,0,15360,10001,0,0,15359,10001,0,0,15359,10002,0,0,15359,10003,0,0,15359,10004,0,0,15359,10008,0,2590,15359,10014,0,5350,15359,10023,0,6789,15358,10035,0,7752,15358,10052,0,8478,15356,10073,0,9096,15351,10068,0,9517,15346,10071,0,9927,15343,10085,0,10311,15340,10106,0,10561,15332,10101,0,10831,15327,10112,0,11121,15317,10104,0,11346,15309,10103,0,11509,15298,10089,0,11681,15285,10068,0,11860,15272,10047,0,12048,15257,10016,0,12244,15240,9973,0,12367,15223,9931,0,12473,15205,9881,0,12582,15185,9824,0,12694,15164,9766,0,12810,15143,9707,0,12930,15121,9643,0,13053,15098,9577,0,13180,15073,9509,0,13310,15049,9445,0,13377,15024,9380,0,13446,14997,9317,0,13516,14969,9254,0,13588,14940,9168,0,13662,14912,9054,0,13737,14883,8941,0,13815,14854,8835,0,13894,14825,8733,0,13975,14797,8636,0,14058,14772,8542,0,14143,14748,8457,0,14230,14724,8375,0,14320,14698,8298,0,14373,14672,8225,0,14420,14646,8125,0,14468,14618,7993,0,14518,14591,7877,0,14569,14562,7765,0,14621,14534,7659,0,14674,14504,7562,0,14730,14475,7470,0,14787,14446,7385,0,14846,14418,7305,0,14907,14390,7230,0,14970,14362,7155,0,15034,14333,7022,0,15099,14278,6906,0,15164,14222,6790,0,15229,14167,6680,0,15294,14112,6585,0,15360,15360,10348,0,0,15360,10348,0,0,15359,10348,0,0,15359,10349,0,0,15359,10349,0,0,15359,10350,0,31,15359,10352,0,3764,15359,10355,0,5949,15359,10360,0,7228,15358,10367,0,8103,15357,10375,0,8703,15356,10385,0,9292,15349,10378,0,9676,15346,10381,0,10108,15342,10387,0,10412,15338,10393,0,10671,15330,10389,0,10950,15323,10390,0,11248,15314,10383,0,11414,15305,10377,0,11580,15293,10364,0,11755,15279,10345,0,11938,15266,10329,0,12128,15249,10301,0,12307,15233,10276,0,12409,15215,10246,0,12516,15196,10184,0,12625,15176,10110,0,12739,15156,10036,0,12855,15134,9955,0,12975,15114,9878,0,13099,15091,9795,0,13225,15068,9714,0,13333,15044,9634,0,13400,15020,9556,0,13468,14995,9480,0,13538,14968,9406,0,13610,14941,9333,0,13684,14914,9265,0,13759,14886,9185,0,13836,14859,9061,0,13914,14830,8942,0,13995,14803,8832,0,14077,14775,8725,0,14162,14751,8625,0,14248,14728,8533,0,14336,14704,8445,0,14381,14680,8363,0,14428,14654,8283,0,14475,14628,8213,0,14524,14602,8097,0,14574,14575,7971,0,14626,14547,7854,0,14679,14519,7743,0,14733,14491,7640,0,14790,14462,7542,0,14848,14434,7454,0,14908,14406,7369,0,14970,14379,7292,0,15034,14352,7219,0,15099,14314,7131,0,15164,14260,7e3,0,15229,14207,6888,0,15294,14152,6777,0,15360,15360,10627,0,0,15360,10627,0,0,15359,10627,0,0,15359,10627,0,0,15359,10628,0,0,15359,10629,0,681,15359,10631,0,4633,15359,10634,0,6420,15359,10639,0,7519,15358,10646,0,8345,15357,10655,0,8951,15354,10661,0,9440,15348,10651,0,9848,15345,10655,0,10270,15341,10660,0,10519,15334,10652,0,10787,15328,10654,0,11075,15319,10644,0,11322,15310,10633,0,11484,15300,10619,0,11654,15286,10597,0,11832,15273,10572,0,12018,15259,10546,0,12211,15242,10509,0,12349,15224,10472,0,12453,15206,10430,0,12560,15187,10385,0,12671,15167,10337,0,12785,15147,10291,0,12902,15126,10241,0,13022,15106,10143,0,13146,15084,10042,0,13273,15062,9945,0,13357,15039,9847,0,13424,15016,9753,0,13492,14994,9664,0,13562,14969,9576,0,13633,14943,9492,0,13706,14917,9412,0,13781,14891,9336,0,13858,14864,9265,0,13936,14837,9177,0,14016,14810,9050,0,14097,14783,8929,0,14181,14756,8814,0,14267,14732,8708,0,14345,14711,8610,0,14390,14687,8514,0,14435,14663,8428,0,14482,14638,8345,0,14531,14613,8270,0,14580,14588,8198,0,14631,14562,8070,0,14683,14535,7946,0,14737,14508,7830,0,14793,14480,7722,0,14850,14452,7620,0,14909,14425,7528,0,14971,14397,7438,0,15035,14370,7355,0,15099,14344,7279,0,15164,14299,7210,0,15229,14247,7119,0,15294,14196,6996,0,15360,15360,10965,0,0,15360,10965,0,0,15359,10965,0,0,15359,10966,0,0,15359,10966,0,0,15359,10967,0,2331,15359,10969,0,5363,15359,10973,0,6876,15358,10978,0,7856,15358,10985,0,8566,15357,10993,0,9220,15351,10986,0,9601,15347,10981,0,10032,15343,10984,0,10373,15340,10986,0,10632,15331,10972,0,10910,15325,10967,0,11207,15315,10948,0,11392,15306,10930,0,11558,15294,10907,0,11732,15280,10872,0,11913,15266,10838,0,12101,15250,10794,0,12292,15233,10748,0,12394,15215,10698,0,12498,15196,10641,0,12607,15177,10583,0,12718,15158,10524,0,12832,15138,10464,0,12950,15118,10403,0,13071,15097,10341,0,13195,15077,10280,0,13317,15057,10201,0,13382,15035,10086,0,13448,15013,9975,0,13516,14992,9870,0,13586,14969,9767,0,13657,14946,9669,0,13730,14920,9576,0,13804,14896,9489,0,13880,14871,9405,0,13958,14845,9328,0,14037,14820,9255,0,14118,14794,9157,0,14201,14767,9026,0,14286,14741,8905,0,14354,14717,8791,0,14398,14695,8688,0,14444,14673,8587,0,14490,14650,8496,0,14538,14626,8410,0,14587,14601,8329,0,14637,14576,8253,0,14688,14551,8176,0,14741,14525,8047,0,14796,14499,7925,0,14853,14472,7811,0,14911,14445,7704,0,14972,14418,7603,0,15035,14391,7515,0,15099,14365,7430,0,15164,14338,7350,0,15229,14290,7274,0,15294,14239,7204,0,15360,15360,11320,0,0,15360,11320,0,0,15359,11320,0,0,15359,11320,0,0,15359,11320,0,0,15359,11320,0,3617,15359,11321,0,6005,15359,11323,0,7294,15358,11325,0,8216,15357,11329,0,8814,15356,11332,0,9370,15349,11324,0,9776,15346,11322,0,10230,15342,11321,0,10483,15336,11316,0,10752,15329,11309,0,11040,15321,11300,0,11305,15310,11286,0,11466,15300,11272,0,11636,15287,11240,0,11813,15272,11193,0,11997,15257,11143,0,12189,15240,11084,0,12337,15224,11024,0,12440,15205,10956,0,12546,15185,10883,0,12655,15167,10809,0,12767,15147,10734,0,12882,15128,10659,0,13e3,15109,10585,0,13121,15089,10508,0,13246,15070,10436,0,13342,15051,10366,0,13407,15031,10296,0,13474,15011,10223,0,13542,14990,10098,0,13611,14970,9979,0,13682,14949,9867,0,13754,14926,9759,0,13828,14902,9658,0,13904,14879,9563,0,13981,14855,9475,0,14060,14830,9391,0,14140,14805,9314,0,14222,14780,9240,0,14306,14754,9127,0,14364,14729,8998,0,14408,14705,8879,0,14452,14683,8769,0,14498,14661,8664,0,14545,14639,8566,0,14594,14616,8477,0,14643,14592,8392,0,14694,14568,8314,0,14746,14543,8240,0,14800,14519,8154,0,14856,14493,8023,0,14913,14467,7907,0,14973,14441,7797,0,15035,14415,7696,0,15099,14388,7598,0,15164,14363,7507,0,15229,14336,7423,0,15294,14286,7342,0,15360,15360,11567,0,0,15360,11567,0,0,15359,11567,0,0,15359,11567,0,0,15359,11567,0,327,15359,11568,0,4580,15359,11569,0,6481,15359,11570,0,7616,15358,11572,0,8436,15357,11575,0,9089,15355,11575,0,9534,15348,11564,0,9966,15345,11561,0,10342,15341,11558,0,10602,15332,11544,0,10881,15326,11535,0,11179,15316,11519,0,11378,15305,11498,0,11544,15294,11476,0,11717,15279,11447,0,11898,15264,11416,0,12086,15247,11380,0,12280,15230,11341,0,12384,15213,11301,0,12488,15194,11250,0,12595,15173,11155,0,12705,15155,11063,0,12818,15136,10970,0,12934,15118,10879,0,13052,15100,10788,0,13174,15081,10697,0,13298,15063,10609,0,13369,15045,10527,0,13434,15027,10445,0,13500,15009,10369,0,13568,14990,10297,0,13637,14971,10216,0,13708,14952,10086,0,13780,14931,9963,0,13853,14910,9848,0,13929,14887,9739,0,14005,14865,9638,0,14083,14843,9543,0,14163,14819,9456,0,14244,14794,9373,0,14328,14770,9294,0,14374,14746,9223,0,14417,14720,9095,0,14462,14696,8970,0,14507,14673,8854,0,14553,14652,8745,0,14601,14631,8643,0,14650,14609,8549,0,14700,14586,8461,0,14751,14562,8378,0,14804,14538,8300,0,14859,14515,8232,0,14916,14490,8139,0,14975,14465,8015,0,15036,14440,7896,0,15099,14414,7789,0,15164,14389,7686,0,15229,14363,7592,0,15294,14338,7506,0,15360,15360,11864,0,0,15360,11864,0,0,15359,11864,0,0,15359,11864,0,0,15359,11864,0,1919,15359,11865,0,5370,15359,11865,0,6987,15359,11866,0,7993,15358,11868,0,8685,15357,11869,0,9306,15351,11859,0,9715,15346,11850,0,10173,15342,11844,0,10457,15337,11834,0,10728,15330,11818,0,11018,15321,11800,0,11295,15310,11773,0,11457,15299,11747,0,11626,15285,11712,0,11804,15271,11675,0,11988,15253,11628,0,12179,15236,11581,0,12332,15219,11531,0,12434,15200,11478,0,12539,15181,11422,0,12647,15161,11364,0,12758,15143,11305,0,12871,15125,11234,0,12988,15108,11124,0,13107,15091,11014,0,13229,15073,10907,0,13333,15056,10804,0,13396,15040,10705,0,13461,15024,10610,0,13528,15008,10522,0,13595,14991,10438,0,13664,14974,10360,0,13735,14955,10285,0,13807,14937,10190,0,13880,14919,10058,0,13954,14899,9936,0,14030,14877,9821,0,14108,14855,9713,0,14187,14834,9614,0,14268,14812,9521,0,14343,14788,9434,0,14385,14764,9353,0,14428,14741,9277,0,14471,14716,9197,0,14516,14692,9067,0,14562,14668,8945,0,14609,14646,8832,0,14657,14625,8724,0,14706,14604,8626,0,14757,14582,8535,0,14809,14559,8450,0,14863,14536,8370,0,14919,14514,8294,0,14977,14490,8225,0,15037,14466,8129,0,15100,14442,8006,0,15164,14417,7896,0,15229,14393,7790,0,15294,14368,7691,0,15360,15360,12220,0,0,15360,12220,0,0,15359,12220,0,0,15359,12220,0,0,15359,12220,0,3406,15359,12220,0,6074,15359,12220,0,7385,15358,12221,0,8311,15357,12221,0,8966,15356,12221,0,9476,15348,12202,0,9914,15345,12194,0,10319,15341,12183,0,10582,15333,12161,0,10865,15326,12140,0,11165,15316,12111,0,11373,15303,12073,0,11540,15291,12034,0,11714,15276,11986,0,11895,15260,11933,0,12083,15241,11872,0,12277,15224,11810,0,12383,15206,11746,0,12486,15187,11678,0,12592,15168,11607,0,12701,15148,11535,0,12813,15130,11463,0,12927,15113,11396,0,13044,15097,11329,0,13164,15082,11264,0,13287,15066,11138,0,13361,15051,11018,0,13425,15035,10902,0,13490,15021,10793,0,13557,15007,10691,0,13624,14993,10595,0,13693,14978,10506,0,13763,14962,10421,0,13835,14944,10340,0,13907,14928,10266,0,13982,14910,10154,0,14057,14891,10025,0,14134,14871,9902,0,14212,14850,9790,0,14292,14830,9686,0,14355,14808,9589,0,14396,14786,9498,0,14439,14762,9414,0,14482,14739,9335,0,14526,14716,9261,0,14571,14691,9170,0,14617,14668,9042,0,14665,14645,8925,0,14713,14623,8816,0,14763,14603,8713,0,14815,14582,8616,0,14867,14560,8526,0,14922,14538,8443,0,14979,14515,8364,0,15038,14493,8293,0,15100,14471,8226,0,15164,14447,8135,0,15229,14424,8017,0,15294,14400,7909,0,15360,15360,12466,0,0,15360,12466,0,0,15359,12466,0,0,15359,12466,0,53,15359,12466,0,4503,15359,12466,0,6569,15359,12466,0,7755,15358,12465,0,8565,15357,12465,0,9250,15354,12460,0,9666,15347,12450,0,10133,15343,12443,0,10442,15337,12433,0,10717,15329,12418,0,11012,15320,12401,0,11294,15308,12379,0,11457,15296,12355,0,11629,15281,12325,0,11807,15266,12295,0,11992,15247,12227,0,12184,15228,12148,0,12335,15209,12069,0,12436,15191,11986,0,12541,15172,11900,0,12648,15153,11813,0,12758,15134,11725,0,12871,15117,11639,0,12986,15102,11557,0,13104,15087,11478,0,13225,15073,11401,0,13329,15059,11328,0,13392,15046,11254,0,13456,15033,11120,0,13521,15019,10994,0,13587,15007,10877,0,13654,14995,10768,0,13723,14983,10666,0,13793,14969,10570,0,13864,14954,10480,0,13937,14938,10396,0,14010,14922,10318,0,14085,14906,10245,0,14162,14888,10116,0,14239,14869,9988,0,14318,14849,9870,0,14367,14829,9763,0,14408,14809,9661,0,14450,14788,9567,0,14493,14765,9479,0,14536,14742,9396,0,14581,14719,9320,0,14627,14696,9250,0,14673,14672,9152,0,14721,14649,9027,0,14770,14626,8912,0,14820,14605,8805,0,14872,14585,8706,0,14926,14564,8614,0,14982,14543,8528,0,15040,14522,8446,0,15101,14500,8371,0,15164,14479,8301,0,15229,14457,8237,0,15294,14434,8157,0,15360,15360,12718,0,0,15360,12718,0,0,15359,12718,0,0,15359,12718,0,1114,15359,12718,0,5383,15359,12718,0,7154,15359,12717,0,8194,15358,12716,0,8858,15356,12714,0,9430,15350,12702,0,9879,15345,12692,0,10307,15341,12682,0,10576,15333,12663,0,10865,15324,12644,0,11172,15314,12619,0,11379,15300,12588,0,11548,15286,12553,0,11724,15270,12516,0,11907,15252,12472,0,12096,15232,12422,0,12290,15212,12373,0,12390,15194,12322,0,12493,15174,12251,0,12600,15156,12145,0,12708,15138,12038,0,12819,15120,11933,0,12933,15104,11830,0,13049,15090,11733,0,13168,15077,11640,0,13288,15065,11551,0,13362,15054,11468,0,13424,15043,11388,0,13488,15032,11312,0,13553,15021,11218,0,13619,15009,11082,0,13687,14999,10958,0,13755,14989,10843,0,13825,14978,10735,0,13895,14965,10635,0,13967,14952,10541,0,14041,14937,10453,0,14115,14922,10371,0,14191,14906,10295,0,14268,14890,10211,0,14341,14872,10079,0,14381,14853,9956,0,14421,14834,9843,0,14463,14814,9738,0,14505,14794,9641,0,14548,14773,9551,0,14592,14751,9465,0,14637,14728,9385,0,14682,14705,9311,0,14729,14683,9242,0,14778,14659,9142,0,14827,14636,9023,0,14878,14614,8913,0,14931,14592,8810,0,14985,14571,8713,0,15042,14552,8625,0,15102,14532,8541,0,15165,14511,8461,0,15229,14490,8386,0,15294,14469,8317,0,15360,15360,13017,0,0,15359,13017,0,0,15359,13017,0,0,15359,13017,0,3137,15359,13017,0,6168,15359,13016,0,7527,15358,13014,0,8457,15357,13012,0,9196,15355,13007,0,9635,15348,12990,0,10116,15344,12978,0,10441,15337,12958,0,10725,15328,12935,0,11027,15318,12906,0,11305,15304,12868,0,11472,15290,12827,0,11646,15273,12780,0,11827,15255,12727,0,12015,15235,12669,0,12208,15214,12606,0,12347,15195,12543,0,12450,15175,12479,0,12555,15156,12414,0,12662,15139,12350,0,12772,15122,12283,0,12884,15106,12158,0,12999,15092,12039,0,13116,15079,11925,0,13235,15068,11817,0,13334,15058,11715,0,13396,15049,11619,0,13459,15041,11528,0,13523,15032,11443,0,13588,15024,11362,0,13654,15015,11287,0,13721,15005,11168,0,13789,14997,11038,0,13858,14988,10917,0,13929,14978,10806,0,14e3,14967,10700,0,14073,14954,10603,0,14147,14941,10512,0,14222,14927,10428,0,14298,14911,10348,0,14356,14896,10275,0,14395,14879,10175,0,14435,14862,10049,0,14476,14843,9932,0,14518,14824,9822,0,14560,14804,9721,0,14603,14784,9627,0,14647,14764,9540,0,14693,14743,9458,0,14739,14720,9382,0,14786,14698,9311,0,14834,14676,9245,0,14884,14654,9150,0,14936,14630,9036,0,14990,14609,8928,0,15045,14587,8826,0,15104,14565,8732,0,15165,14545,8642,0,15229,14526,8560,0,15294,14507,8481,0,15360,15360,13341,0,0,15360,13341,0,0,15359,13341,0,0,15359,13341,0,4417,15359,13340,0,6720,15359,13340,0,7981,15358,13339,0,8769,15357,13336,0,9401,15351,13328,0,9868,15345,13320,0,10311,15340,13310,0,10591,15331,13280,0,10889,15321,13246,0,11205,15308,13204,0,11400,15293,13154,0,11573,15276,13096,0,11753,15258,13033,0,11940,15237,12962,0,12132,15215,12885,0,12308,15194,12807,0,12410,15174,12728,0,12514,15155,12649,0,12621,15137,12570,0,12730,15121,12492,0,12841,15106,12417,0,12954,15092,12345,0,13070,15080,12263,0,13188,15070,12131,0,13308,15061,12007,0,13371,15054,11892,0,13433,15047,11783,0,13496,15041,11681,0,13560,15035,11586,0,13625,15029,11495,0,13691,15022,11411,0,13758,15015,11332,0,13826,15008,11254,0,13895,14999,11118,0,13965,14992,10994,0,14036,14983,10877,0,14108,14973,10769,0,14181,14962,10668,0,14256,14950,10574,0,14331,14937,10487,0,14372,14922,10406,0,14411,14907,10330,0,14450,14891,10259,0,14491,14875,10150,0,14532,14858,10029,0,14573,14840,9915,0,14616,14821,9812,0,14659,14802,9715,0,14704,14782,9625,0,14749,14762,9541,0,14795,14742,9463,0,14843,14721,9389,0,14892,14699,9319,0,14942,14677,9254,0,14994,14655,9172,0,15049,14634,9059,0,15106,14611,8952,0,15166,14590,8853,0,15229,14569,8759,0,15294,14548,8673,0,15360,15360,13549,0,0,15359,13549,0,0,15359,13549,0,343,15359,13549,0,5436,15359,13548,0,7310,15359,13547,0,8366,15358,13545,0,9140,15356,13541,0,9629,15348,13529,0,10135,15343,13518,0,10463,15334,13502,0,10759,15324,13482,0,11073,15312,13457,0,11334,15296,13427,0,11506,15277,13391,0,11686,15258,13353,0,11871,15237,13309,0,12063,15214,13216,0,12260,15192,13119,0,12375,15171,13022,0,12478,15151,12925,0,12584,15133,12829,0,12693,15117,12736,0,12803,15103,12644,0,12916,15091,12557,0,13030,15080,12474,0,13147,15071,12395,0,13266,15064,12320,0,13349,15057,12212,0,13410,15053,12083,0,13472,15048,11961,0,13536,15045,11847,0,13600,15041,11740,0,13665,15037,11640,0,13731,15033,11547,0,13798,15028,11460,0,13865,15022,11379,0,13934,15016,11303,0,14004,15009,11202,0,14075,15001,11072,0,14146,14993,10953,0,14219,14984,10842,0,14293,14974,10738,0,14351,14963,10641,0,14389,14951,10552,0,14428,14938,10469,0,14467,14924,10391,0,14507,14909,10319,0,14547,14893,10252,0,14588,14877,10140,0,14630,14861,10024,0,14673,14843,9916,0,14716,14826,9815,0,14760,14807,9721,0,14806,14788,9634,0,14852,14768,9552,0,14900,14749,9475,0,14949,14729,9403,0,15e3,14709,9335,0,15053,14688,9272,0,15109,14667,9212,0,15167,14646,9101,0,15230,14625,8999,0,15294,14604,8902,0,15360,15360,13793,0,0,15359,13793,0,0,15359,13793,0,2562,15359,13793,0,6300,15359,13792,0,7790,15358,13790,0,8712,15357,13786,0,9400,15350,13775,0,9896,15345,13763,0,10341,15337,13746,0,10636,15327,13723,0,10950,15314,13694,0,11272,15297,13657,0,11445,15278,13614,0,11625,15257,13568,0,11811,15234,13515,0,12002,15210,13457,0,12199,15187,13398,0,12344,15165,13339,0,12448,15145,13248,0,12554,15127,13131,0,12662,15112,13018,0,12772,15098,12908,0,12884,15087,12804,0,12998,15079,12705,0,13114,15072,12611,0,13232,15066,12523,0,13331,15062,12439,0,13392,15058,12361,0,13454,15055,12287,0,13516,15054,12152,0,13579,15052,12026,0,13644,15050,11908,0,13709,15048,11798,0,13774,15046,11696,0,13841,15043,11600,0,13909,15039,11511,0,13977,15035,11427,0,14047,15029,11350,0,14117,15023,11278,0,14188,15016,11159,0,14260,15008,11035,0,14333,15e3,10920,0,14371,14991,10814,0,14409,14981,10716,0,14447,14970,10625,0,14485,14958,10540,0,14524,14946,10461,0,14564,14932,10387,0,14605,14918,10318,0,14646,14903,10253,0,14687,14887,10145,0,14730,14871,10033,0,14773,14855,9929,0,14818,14838,9830,0,14863,14821,9738,0,14910,14804,9655,0,14958,14785,9576,0,15007,14767,9502,0,15059,14748,9434,0,15112,14729,9369,0,15169,14710,9308,0,15230,14691,9251,0,15294,14671,9178,0,15360,15360,14079,0,0,15359,14079,0,0,15359,14079,0,4365,15359,14078,0,7048,15359,14077,0,8304,15358,14074,0,9142,15355,14067,0,9668,15346,14049,0,10213,15340,14033,0,10522,15329,14005,0,10838,15315,13972,0,11171,15297,13928,0,11391,15276,13875,0,11572,15253,13818,0,11759,15228,13752,0,11952,15202,13682,0,12150,15177,13609,0,12320,15154,13536,0,12424,15135,13465,0,12530,15117,13394,0,12638,15103,13326,0,12748,15092,13211,0,12860,15082,13087,0,12974,15076,12970,0,13090,15071,12860,0,13207,15068,12755,0,13319,15066,12658,0,13379,15065,12566,0,13440,15064,12479,0,13502,15064,12399,0,13565,15064,12323,0,13628,15064,12220,0,13692,15064,12090,0,13757,15064,11970,0,13823,15063,11857,0,13890,15062,11753,0,13957,15060,11655,0,14025,15057,11564,0,14094,15053,11479,0,14164,15048,11400,0,14234,15043,11327,0,14306,15037,11256,0,14357,15030,11130,0,14393,15022,11012,0,14430,15013,10903,0,14468,15004,10800,0,14506,14994,10706,0,14544,14984,10619,0,14583,14973,10538,0,14623,14961,10462,0,14663,14949,10391,0,14704,14936,10325,0,14746,14922,10264,0,14788,14908,10173,0,14832,14893,10066,0,14876,14877,9966,0,14921,14862,9872,0,14968,14846,9784,0,15016,14830,9702,0,15065,14814,9625,0,15117,14797,9554,0,15172,14780,9487,0,15231,14763,9425,0,15294,14745,9365,0,15360,15360,14374,0,0,15359,14374,0,0,15359,14374,0,5645,15359,14374,0,7646,15358,14372,0,8718,15357,14370,0,9451,15348,14361,0,9999,15342,14351,0,10418,15330,14336,0,10739,15315,14296,0,11077,15295,14243,0,11347,15271,14179,0,11531,15245,14105,0,11720,15217,14024,0,11916,15189,13937,0,12116,15162,13848,0,12304,15139,13759,0,12409,15120,13672,0,12516,15104,13589,0,12624,15093,13509,0,12735,15084,13432,0,12847,15078,13360,0,12961,15074,13272,0,13077,15072,13143,0,13194,15072,13022,0,13312,15073,12908,0,13372,15074,12801,0,13433,15076,12700,0,13495,15077,12606,0,13557,15079,12518,0,13620,15081,12436,0,13683,15082,12359,0,13748,15083,12288,0,13813,15084,12156,0,13879,15084,12033,0,13945,15084,11920,0,14012,15083,11813,0,14080,15082,11715,0,14148,15079,11623,0,14217,15076,11537,0,14287,15072,11458,0,14347,15068,11383,0,14382,15062,11313,0,14419,15056,11234,0,14455,15049,11115,0,14492,15042,11004,0,14529,15034,10900,0,14567,15025,10803,0,14606,15016,10713,0,14644,15006,10628,0,14684,14996,10552,0,14724,14985,10480,0,14764,14975,10414,0,14806,14963,10351,0,14848,14951,10293,0,14891,14939,10237,0,14935,14926,10135,0,14980,14913,10038,0,15026,14900,9948,0,15074,14886,9863,0,15124,14871,9782,0,15176,14856,9706,0,15232,14841,9635,0,15294,14826,9569,0,15360,15360,14569,0,0,15359,14569,0,1616,15359,14569,0,6699,15359,14568,0,8308,15358,14565,0,9245,15350,14557,0,9803,15343,14546,0,10329,15329,14528,0,10658,15311,14503,0,11006,15287,14469,0,11316,15258,14428,0,11505,15227,14381,0,11699,15194,14322,0,11899,15164,14215,0,12103,15138,14106,0,12300,15117,14001,0,12406,15101,13899,0,12514,15089,13802,0,12624,15082,13710,0,12736,15077,13622,0,12849,15076,13539,0,12964,15076,13461,0,13080,15078,13387,0,13198,15081,13317,0,13314,15084,13192,0,13374,15088,13068,0,13435,15092,12952,0,13497,15096,12844,0,13559,15099,12742,0,13621,15102,12647,0,13685,15105,12558,0,13748,15107,12475,0,13813,15109,12398,0,13878,15110,12325,0,13943,15111,12229,0,14010,15111,12103,0,14076,15111,11987,0,14144,15110,11879,0,14212,15108,11780,0,14280,15106,11687,0,14343,15104,11601,0,14377,15101,11521,0,14413,15097,11446,0,14448,15093,11377,0,14484,15088,11312,0,14521,15083,11240,0,14557,15077,11127,0,14594,15070,11022,0,14632,15063,10926,0,14670,15056,10835,0,14708,15048,10751,0,14747,15040,10671,0,14787,15031,10597,0,14827,15022,10526,0,14867,15012,10461,0,14909,15003,10400,0,14951,14992,10343,0,14995,14982,10290,0,15039,14972,10240,0,15085,14961,10148,0,15132,14951,10062,0,15182,14939,9980,0,15236,14928,9903,0,15295,14916,9829,0,15360,15360,14795,0,0,15359,14795,0,4596,15359,14794,0,7637,15358,14793,0,8894,15352,14785,0,9638,15341,14771,0,10262,15324,14747,0,10609,15299,14713,0,10974,15265,14666,0,11309,15227,14610,0,11505,15189,14547,0,11707,15153,14481,0,11914,15124,14416,0,12124,15104,14353,0,12313,15090,14252,0,12423,15082,14138,0,12533,15078,14030,0,12646,15079,13927,0,12760,15081,13830,0,12875,15085,13737,0,12991,15090,13649,0,13109,15096,13566,0,13228,15102,13487,0,13330,15107,13412,0,13390,15112,13341,0,13451,15118,13239,0,13513,15122,13114,0,13575,15127,12997,0,13638,15130,12888,0,13701,15134,12785,0,13764,15136,12689,0,13828,15139,12600,0,13893,15141,12516,0,13958,15142,12439,0,14023,15143,12367,0,14089,15144,12299,0,14156,15144,12186,0,14223,15143,12069,0,14290,15142,11961,0,14347,15141,11860,0,14381,15139,11766,0,14416,15137,11678,0,14450,15135,11598,0,14485,15132,11523,0,14521,15129,11454,0,14556,15126,11389,0,14592,15122,11329,0,14628,15118,11273,0,14665,15113,11177,0,14702,15108,11079,0,14739,15103,10987,0,14777,15097,10901,0,14815,15092,10820,0,14854,15085,10745,0,14893,15079,10674,0,14933,15072,10607,0,14973,15065,10546,0,15014,15058,10488,0,15056,15051,10433,0,15100,15043,10382,0,15145,15036,10333,0,15191,15028,10287,0,15241,15019,10244,0,15296,15011,10166,0,15360,15360,15057,0,0,15359,15057,0,6586,15358,15055,0,8578,15348,15044,0,9545,15331,15022,0,10250,15298,14980,0,10631,15249,14917,0,11029,15194,14839,0,11352,15145,14759,0,11562,15110,14683,0,11778,15090,14612,0,11997,15081,14547,0,12219,15080,14484,0,12366,15084,14424,0,12480,15091,14365,0,12596,15099,14281,0,12712,15108,14171,0,12830,15116,14064,0,12949,15124,13961,0,13068,15131,13863,0,13189,15138,13768,0,13310,15144,13679,0,13372,15149,13594,0,13433,15154,13513,0,13495,15159,13438,0,13557,15163,13367,0,13620,15166,13289,0,13683,15169,13163,0,13746,15172,13046,0,13810,15174,12937,0,13874,15176,12834,0,13938,15178,12739,0,14003,15179,12650,0,14068,15180,12567,0,14133,15181,12490,0,14199,15181,12418,0,14265,15182,12351,0,14332,15182,12288,0,14367,15181,12173,0,14400,15181,12065,0,14434,15180,11964,0,14468,15179,11871,0,14502,15178,11784,0,14536,15176,11703,0,14571,15175,11627,0,14605,15173,11557,0,14640,15171,11491,0,14675,15169,11430,0,14711,15166,11373,0,14746,15164,11320,0,14782,15161,11270,0,14818,15158,11183,0,14855,15155,11095,0,14892,15152,11013,0,14929,15148,10937,0,14967,15145,10865,0,15005,15141,10797,0,15043,15137,10735,0,15083,15134,10677,0,15123,15130,10623,0,15164,15126,10572,0,15207,15122,10524,0,15252,15118,10478,0,15300,15113,10436,0,15360,15359,15351,0,0,15233,15224,0,9232,15083,15061,0,10256,15131,15084,0,10776,15166,15081,0,11280,15186,15053,0,11540,15197,15010,0,11800,15204,14955,0,12060,15209,14893,0,12304,15212,14826,0,12434,15214,14755,0,12564,15216,14684,0,12694,15217,14612,0,12824,15218,14541,0,12954,15219,14473,0,13084,15219,14406,0,13214,15220,14343,0,13328,15220,14228,0,13393,15220,14113,0,13458,15221,14004,0,13523,15221,13900,0,13588,15221,13803,0,13653,15221,13711,0,13718,15222,13624,0,13783,15222,13543,0,13848,15222,13466,0,13913,15222,13395,0,13978,15222,13328,0,14043,15222,13218,0,14108,15222,13101,0,14173,15222,12991,0,14238,15222,12889,0,14303,15222,12794,0,14352,15222,12705,0,14384,15222,12622,0,14417,15222,12545,0,14449,15222,12474,0,14482,15222,12407,0,14514,15222,12345,0,14547,15222,12287,0,14579,15222,12180,0,14612,15222,12080,0,14644,15222,11987,0,14677,15222,11901,0,14709,15222,11821,0,14742,15222,11746,0,14774,15222,11676,0,14807,15222,11612,0,14839,15222,11552,0,14872,15222,11496,0,14904,15222,11444,0,14937,15222,11395,0,14969,15222,11350,0,15002,15222,11308,0,15034,15221,11268,0,15067,15221,11200,0,15099,15221,11131,0,15132,15221,11067,0,15164,15221,11007,0,15197,15221,10952,0,15229,15221,10899,0,15262,15221,10850,0,15294,15221,10805,0,15327,15221,10762,0,15360]),ar={lambert:rr,ggx:ir},or={lambert:`a391de32f868fd4aa8774917b793174b7be804c08e2fb8924c30f31d7aa8dcd7`,ggx:`fa1ecbc6deb3c85ddf603cdf1e98e30279444f905eb1cebb849d761b570dd696`};function sr(){return{lambert:new Uint16Array(rr),ggx:new Uint16Array(ir)}}function cr(e){return _(h(new Uint8Array(e.buffer,e.byteOffset,e.byteLength)))}var lr=new WeakMap;function ur(e){let t=ce(e.bytes);if(t===void 0)return e;let{key:n,digest:r,metadata:i}=e,a={key:n,get bytes(){return t.read()},...r===void 0?{}:{digest:r},...i===void 0?{}:{metadata:i}};return lr.set(a,t),a}var dr=Object.getPrototypeOf(Uint8Array.prototype),M=(e,t)=>Object.getOwnPropertyDescriptor(e,t)?.get,fr=M(dr,Symbol.toStringTag),pr=M(dr,`buffer`),mr=M(dr,`byteOffset`),hr=M(dr,`byteLength`),gr=M(ArrayBuffer.prototype,`byteLength`),_r=ArrayBuffer.prototype,vr=Object.getPrototypeOf;function yr(e,t){if(fr&&pr&&mr&&hr&&gr)try{if(fr.call(e)!==`Uint8Array`)return;let n=pr.call(e);if(vr(n)!==_r)return;gr.call(n);let r=mr.call(e),i=hr.call(e);return typeof r!=`number`||r%4!=0||typeof i!=`number`||t>i?void 0:new Uint32Array(n,r+16,Math.floor((t-16)/4))}catch{return}}function br(e,t){let n=e.length;if(n!==t.length)return!1;if(Uint8Array.prototype.values.call(e),e===t)return!0;let r=0;if(Number.isSafeInteger(n)&&n>=256){for(;r<16;r++)if(e[r]!==t[r])return!1;let i=yr(t,n),a=i===void 0?void 0:yr(e,n);if(a!==void 0&&i!==void 0){for(let e=0;e<a.length;e++)if(a[e]!==i[e])return!1;r+=a.length*4}}for(;r<n;r+=1)if(e[r]!==t[r])return!1;return!0}function xr(e,t){if(e===t)return typeof e==`number`&&!Number.isFinite(e)?void 0:!0;if(e!==void 0&&t!==void 0&&typeof e==typeof t){if(typeof e==`number`)return Number.isFinite(e)&&Number.isFinite(t)?!1:void 0;if(typeof e==`string`||typeof e==`boolean`)return!1;if(e!==null&&t!==null&&typeof e==`object`)return Cr(e,t)}}function Sr(e,t){if(e.length!==t.length)return!1;let n=!1;for(let r=0;r<e.length;r++){let i=xr(e[r],t[r]);if(i===!1)return!1;i===void 0&&(n=!0)}return!n||void 0}function Cr(e,t){let n=Array.isArray(e);if(n!==Array.isArray(t))return!1;if(n)return Sr(e,t);let r=Object.keys(e),i=Object.keys(t);if(r.length!==i.length)return;let a=!1;for(let n=0;n<r.length;n++){let o=r[n];if(o!==i[n])return;let s=xr(e[o],t[o]);if(s===!1)return!1;s===void 0&&(a=!0)}return!a||void 0}function wr(e,t){if(e===t)return typeof e==`object`&&e?!0:void 0;if(typeof e==`object`&&typeof t==`object`&&e!==null&&t!==null&&ae(e)&&ae(t))return xr(e,t)}function Tr(e,t){let n=e.metadata?.paramSchema,r=t.metadata?.paramSchema;return n===r?!0:wr(n,r)??JSON.stringify(n)===JSON.stringify(r)}function Er(e,t){let n=e.metadata?.abi,r=e.metadata?.receipt,i=t.metadata?.abi,a=t.metadata?.receipt;if(n===i&&r===a)return!0;let o=n===i||wr(n,i),s=r===a||wr(r,a);return o===!1||s===!1?!1:o===!0&&s===!0||JSON.stringify([n,r])===JSON.stringify([i,a])}function Dr(e,t){return e.digest!==void 0&&e.digest===t.digest||br(e.bytes,t.bytes)}function Or(e,t,n,r,i){return{code:`material-artifact-conflict`,expected:r,hint:i,detail:{key:t.key,dimension:n,...e.digest?{existingDigest:e.digest}:{},...t.digest?{incomingDigest:t.digest}:{}}}}function kr(e,t){if(!Dr(e,t))return Or(e,t,`bytes`,`one immutable artifact byte sequence per specialization key`,`re-cook the conflicting specialization and publish one artifact digest`);if(!Tr(e,t))return Or(e,t,`param-schema`,`one immutable parameter schema per specialization key`,`re-cook the conflicting specialization with one canonical parameter schema`);if(!Er(e,t))return Or(e,t,`receipt`,`one immutable ABI receipt per specialization key`,`re-cook the conflicting specialization with one canonical ABI receipt`)}var Ar=class{#e=new Map;register(e){let t=this.#e.get(e.key);if(t!==void 0){let n=kr(t,e);return n===void 0?f(t):g(n)}let n=Object.freeze(e);return this.#e.set(e.key,n),f(n)}get(e){return this.#e.get(e)}inspect(e){let t=this.#e.get(e);if(t!==void 0)return{key:t.key,...t.digest===void 0?{}:{digest:t.digest},byteLength:lr.get(t)?.byteLength??t.bytes.byteLength,...t.metadata===void 0?{}:{metadata:t.metadata}}}storageStats(){let e=new Set,t=0,n=0,r=0,i=0;for(let a of this.#e.values()){let o=lr.get(a);if(o===void 0){let e=a.bytes.byteLength;i+=e,t+=e}else t+=o.byteLength,n++,e.has(o.storageIdentity)||(e.add(o.storageIdentity),r+=o.storedByteLength)}return{artifacts:this.#e.size,logicalBytes:t,compressedArtifacts:n,compressedGroups:e.size,compressedBytes:r,ordinaryBytes:i}}},jr=`fs_depth_masked`,N=1,P=2,Mr=4,Nr=8,Pr=16;function Fr(e){switch(e){case`fs_main`:return N;case`fs_opaque`:return P;case`fs_forward_screen`:return Mr;case jr:return Nr;case`fs_ao_input`:return Pr;default:return 0}}function Ir(e,t=N|P|Mr,n){let r=0,i=0,a=!1;for(let o of e){if(n!==void 0){let e=n.get(o.name);e===void 0?n.set(o.name,o):e!==null&&e.stage!==o.stage&&n.set(o.name,null)}if(o.name===`fs_ao_input`&&(a=!0),o.stage!==`fragment`)continue;let e=Fr(o.name);if((e&(t|Nr|Pr))===0||(r&e)!==0)continue;r|=e;let s=o.effects;s&&!s.writesDepth&&!s.writesSampleMask&&!s.writesStorage&&(i|=e)}let o=r&Nr||Pr,s=(i&o)!==0&&(!a||(i&Pr)!==0);return r&Nr|(s?i&(N|P|Mr):0)}var Lr=new WeakMap;function Rr(e){if(Lr.has(e))return;let t=new Map,n=Ir(e,N|P|Mr,t);Lr.set(e,{depth:n,names:t})}function zr(e,t,n){if(e===void 0||t==null)return;let r=Lr.get(e);if(r!==void 0){let e=r.names.get(t);if(e!==null)return n===void 0||e?.stage===n?e:void 0}for(let r of e)if(r.name===t&&(n===void 0||r.stage===n))return r}function Br(e){let t=e.entryPoints,n=t===void 0?void 0:Lr.get(t)?.depth;return(n===void 0?t?.some(e=>e.stage===`fragment`&&e.name===`fs_depth_masked`):(n&Nr)!==0)?jr:`fs_ao_input`}function Vr(e,t){let n=Fr(t)&(N|P|Mr);if(n===0)return!1;let r=e.entryPoints;return r!==void 0&&((Lr.get(r)?.depth??Ir(r,n))&n)!==0}var Hr=/@location\s*\(\s*(\d+)u?\s*\)(?:\s*@\w+(?:\s*\([^)]*\))?)*\s*([A-Za-z_]\w*)\s*:/gu;function Ur(e,t){let n=RegExp(`@vertex\\s+fn\\s+${t}\\s*\\(`,`u`).exec(e);if(n===null)return;let r=n.index+n[0].length-1,i=0;for(let t=r;t<e.length;t+=1)if(e[t]===`(`&&(i+=1),e[t]===`)`&&(--i,i===0))return e.slice(r+1,t)}function Wr(e){let t=[],n=0,r=0;for(let i=0;i<=e.length;i+=1){let a=e[i];if(a===`<`||a===`(`)n+=1;else if(a===`>`||a===`)`)--n;else if(a===`,`&&n===0||i===e.length){let n=e.slice(r,i).trim();n.length>0&&t.push(n),r=i+1}}return t}function Gr(e,t){if(/@location\s*\(/u.test(t))return t;let n=/:\s*([A-Za-z_]\w*)\s*$/u.exec(t)?.[1];return n===void 0?``:RegExp(`\\bstruct\\s+${n}\\s*\\{([^}]*)\\}`,`u`).exec(e)?.[1]??``}function Kr(e,t){if(!/^[A-Za-z_]\w*$/u.test(t))return[];let n=l(e),r=Ur(n,t);if(r===void 0)return[];let i=[];for(let e of Wr(r))if(!/^@builtin\s*\(/u.test(e))for(let t of Gr(n,e).matchAll(Hr))i.push({location:Number(t[1]),name:JSON.parse(JSON.stringify(t[2]??``))});return i}var qr=Object.freeze([]);function Jr(e,t){if(t===void 0||e.forwardFog===t)return e;if(t!==`height-vertex/1`)throw TypeError(`Unsupported Forward fog contract`);return Object.freeze({...e,forwardFog:t})}function Yr(e){return Zr(l(e)).uvSetCount}function Xr(e){return Zr(l(e)).vertexInputRequired}function Zr(e){let t=new Set;for(let n of e.matchAll(/@vertex\s*fn\s+\w+\s*\(\s*\w+\s*:\s*([A-Za-z_]\w*)\b/gu))n[1]!==void 0&&t.add(n[1]);for(let n of e.matchAll(/struct\s+([A-Za-z_]\w*)\s*\{([^}]*)\}/gu)){let e=n[1],r=n[2];if(e===void 0||r===void 0||!t.has(e))continue;let i=0;for(let e of r.matchAll(/@location\s*\(\s*(\d+)\s*\)\s+([A-Za-z_]\w*)/gu)){let t=e[2];if(t===`uv`){i=Math.max(i,1);continue}let n=t?.match(/^uv(\d+)_?$/u)?.[1];n!==void 0&&(i=Math.max(i,Number(n)+1))}if(/@location\s*\(/u.test(r))return{uvSetCount:i>0?i:void 0,vertexInputRequired:!0}}return{uvSetCount:void 0,vertexInputRequired:/@vertex\s*fn[^{]*\([^)]*@location\s*\(/u.test(e)}}function Qr(e){let t=e.matchAll(/((?:@\w+\s*\([^)]*\)\s*)+)var\s*<\s*uniform\s*>\s*([A-Za-z_]\w*)\s*:/gu),n=0,r=!1;for(let i of t){n++;let t=i[1]??``,a=/@group\s*\(\s*(\d+)u?\s*\)/u.exec(t),o=/@binding\s*\(\s*(\d+)u?\s*\)/u.exec(t);if(a===null||o===null)return!0;if(Number(a[1])!==1||Number(o[1])!==0)continue;r=!0;let s=i[2];if(s===void 0)return!0;let c=e.matchAll(RegExp(`\\b${s}\\b`,`gu`));if(c.next(),!c.next().done)return!0}return!r||n!==[...e.matchAll(/\bvar\s*<\s*uniform\s*>/gu)].length}function $r(e){let t=[],n=0;for(let r of e.matchAll(/((?:@\w+\s*\([^)]*\)\s*)+)var\b/gu)){let e=r[1]??``;if(!e.includes(`@group`)&&!e.includes(`@binding`))continue;let i=/@group\s*\(\s*(\d+)u?\s*\)/u.exec(e),a=/@binding\s*\(\s*(\d+)u?\s*\)/u.exec(e);if(i===null||a===null)return;n+=1,Number(i[1])===1&&t.push(Number(a[1]))}return n>0&&n===[...e.matchAll(/@group\s*\(/gu)].length?Object.freeze(t):void 0}function ei(e,t){return e===t?!0:e===void 0||t===void 0?!1:e.length===t.length&&e.every((e,n)=>{let r=t[n];return r!==void 0&&e.name===r.name&&e.stage===r.stage&&e.bindings.length===r.bindings.length&&e.bindings.every((e,t)=>{let n=r.bindings[t];return n!==void 0&&e.group===n.group&&e.binding===n.binding&&(e.fields===n.fields||e.fields!==void 0&&n.fields!==void 0&&e.fields.length===n.fields.length&&e.fields.every((e,t)=>e===n.fields?.[t]))})})}function ti(e,t){return e===t||e!==void 0&&t!==void 0&&e.mayDiscard===t.mayDiscard&&e.writesDepth===t.writesDepth&&e.writesSampleMask===t.writesSampleMask&&e.writesStorage===t.writesStorage}function ni(e,t){return ei(e,t)&&(e===t||(e?.every((e,n)=>ti(e.effects,t?.[n]?.effects))??!1))}function F(e,t){if(t===void 0||e.entryPoints===t)return e;if(e.entryPoints!==void 0){if(ni(e.entryPoints,t))return e;if(!ei(e.entryPoints,t))throw Error(`ShaderRegistry: conflicting shader entry read contract for immutable source`);let n=e.entryPoints;if(t=t.map((e,t)=>{let r=n[t]?.effects;if(r!==void 0&&e.effects!==void 0&&!ti(r,e.effects))throw Error(`ShaderRegistry: conflicting shader entry effects for immutable source`);return r===void 0?e:{...e,effects:r}}),ni(n,t))return e}let n=ae(t)?t:t.map(e=>Object.freeze({...e,...e.effects===void 0?{}:{effects:Object.freeze({...e.effects})},bindings:Object.freeze(e.bindings.map(e=>Object.freeze({...e,...e.fields===void 0?{}:{fields:Object.freeze([...e.fields])}})))})),r=Object.freeze(n);return Rr(r),Object.freeze(Object.defineProperties({},{...Object.getOwnPropertyDescriptors(e),entryPoints:{value:r,enumerable:!0}}))}function ri(e,t){let n=typeof e==`string`?new p([e]):e,r=ii(n.read());return F(Object.freeze({sourceReference:n,get source(){return n.read()},identity:`sha256:${n.identity}`,...r}),t)}function ii(e){let t=l(e),n=[...t.matchAll(/@group\s*\(\s*2\s*\)\s*@binding\s*\(\s*(\d+)\s*\)/gu)].map(e=>Number(e[1])),r=n.includes(1)||n.includes(2),i=/@group\s*\(\s*0\s*\)\s*@binding\s*\(\s*(?:30|33)\s*\)\s*var\b/u.test(t);return{vertexInputs:Object.freeze(Object.fromEntries([...t.matchAll(/@vertex\s+fn\s+([A-Za-z_]\w*)/gu)].map(t=>[t[1],Object.freeze(Kr(e,t[1]).map(e=>Object.freeze(e)))]))),hasFragmentStage:e.includes(`@fragment`),hasTemporalEntries:e.includes(`fn vs_temporal`)&&e.includes(`fn fs_temporal`),usesStorageBuffer:/var\s*<\s*storage(?:\s*,|\s*>)/u.test(e),sampledUserTextureFields:Object.freeze(ie(e,qr)),group2:r?i?`skin-cluster`:`skin`:i?`cluster`:`mesh`,probeBlendRecordRequired:/@group\s*\(\s*3\s*\)\s*@binding\s*\(\s*1\s*\)\s*var\s*<\s*storage\s*(?:,\s*read\s*)?>\s*\w+\s*:\s*array\s*<\s*vec4\s*<\s*f32\s*>\s*>/u.test(t),...Zr(t),materialUniformRequired:Qr(t),materialBindings:$r(t),overrideIds:Object.freeze([...new Set([...t.matchAll(/@id\s*\(\s*(\d+)u?\s*\)\s*override\b/gu)].map(e=>String(Number(e[1]))))])}}function ai(e,t){let n=new Uint8Array(e);le(e,n);let r=ce(n);return r===void 0?{bytes:n,digest:t}:{get bytes(){return r.read()},digest:t}}function oi(e){if(e.source!==void 0)return e.source;let t=e.bytes;if(t===void 0)throw TypeError(`Cannot read an unprepared material program`);return e.source=ci(t,e.digest),e.source}var si=new TextDecoder(`utf-8`,{fatal:!0});function ci(e,t){if(e[0]!==239||e[1]!==187||e[2]!==191){let n;try{n=si.decode(e)}catch{n=void 0}if(n!==void 0)return p.fromVerifiedUtf8(n,t.slice(7))}return new p([new TextDecoder().decode(e)])}var li=`needs storage buffers`,ui=[`ATMOSPHERE_AVAILABLE`,`CLUSTER_FORWARD_AVAILABLE`,`EXTENDED_LIGHTING_AVAILABLE`,`PROBE_BLEND_AVAILABLE`,`PROJECTOR_AVAILABLE`,`REFLECTION_FALLBACK_AVAILABLE`,`FORWARD_INLINE_SSR`,`TRANSMISSION_AVAILABLE`,`VISIBLE_SURFACE_AVAILABLE`,`WATER_INFO_RGBA16`];function di(e){if(e.COVERAGE_ONLY===!0)for(let t of ui)Object.hasOwn(e,t)&&(e[t]=!1)}var fi=[{axis:`FORWARD_INLINE_SSR`,value:!1,when:{EXTENDED_LIGHTING_AVAILABLE:!1},reason:`inline SSR needs the extended View texture contract`},{axis:`FORWARD_INLINE_SSR`,value:!1,when:{REFLECTION_FALLBACK_AVAILABLE:!0},reason:`reflection fallback MRT selects the separate SSR route`},{axis:`FORWARD_INLINE_SSR`,value:!1,when:{VISIBLE_SURFACE_AVAILABLE:!0},reason:`visible-surface geometry uses the deferred G-buffer`},{axis:`WATER_WAVES_AVAILABLE`,value:!1,when:{STORAGE_BUFFER_AVAILABLE:!1},reason:`Water frame descriptors and mesh tile records need storage buffers`},{axis:`WATER_INFO_RGBA16`,value:!1,when:{WATER_WAVES_AVAILABLE:!1,STANDARD_LEAN_INPUTS:!1},reason:`ordinary non-lean rows do not sample the WaterInfo format; lean keeps its four maintained compile lanes`},{axis:`ATMOSPHERE_AVAILABLE`,value:!1,when:{STORAGE_BUFFER_AVAILABLE:!1},reason:li},{axis:`ATMOSPHERE_AVAILABLE`,value:!1,when:{EXTENDED_LIGHTING_AVAILABLE:!1},reason:`the atmosphere sampled-texture limit is above the extended-lighting limit`},{axis:`PROBE_BLEND_AVAILABLE`,value:!1,when:{STORAGE_BUFFER_AVAILABLE:!1},reason:li},{axis:`EXTENDED_LIGHTING_AVAILABLE`,value:!1,when:{STORAGE_BUFFER_AVAILABLE:!1},reason:li},{axis:`GPU_DRIVEN_SCENE_INDEX_AVAILABLE`,value:!1,when:{STORAGE_BUFFER_AVAILABLE:!1},reason:li},{axis:`GPU_SCENE_DIRECT`,value:!1,when:{GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!0},reason:`scene-index draws already address the scene tables through visibleItems`},{axis:`GPU_SCENE_DIRECT`,value:!1,when:{SKINNING_DISABLED:!1},reason:`skinned draws take their world from the skin palette`},{axis:`GPU_SCENE_DIRECT`,value:!1,when:{COVERAGE_ONLY:!0},reason:`the temporal coverage entry runs on the scene-index lane`},{axis:`GPU_SCENE_DIRECT`,value:!1,when:{CLUSTER_FORWARD_AVAILABLE:!0,STORAGE_BUFFER_AVAILABLE:!0},reason:`storage-cluster draws select Standard mesh or indexed Scene inputs`},{axis:`EXTENDED_LIGHTING_AVAILABLE`,value:!1,when:{PROJECTOR_AVAILABLE:!1},reason:`the extended-lighting sampled-texture limit is above the projector limit`},{axis:`ALPHA_MASK`,value:!1,when:{COVERAGE_ONLY:!0},reason:`coverage applies its own alpha and hash gates`},...[!1,!0].flatMap(e=>ui.map(t=>({axis:t,value:!1,when:t===`REFLECTION_FALLBACK_AVAILABLE`?{COVERAGE_ONLY:!0,CLIPPING_PLANES:e}:{COVERAGE_ONLY:!0,CLIPPING_PLANES:e,REFLECTION_FALLBACK_AVAILABLE:!1},reason:`Standard coverage reads neither lighting nor WaterInfo format-specific inputs`}))),{axis:`STORAGE_BUFFER_AVAILABLE`,value:!0,when:{VISIBLE_SURFACE_AVAILABLE:!0,GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!1,COVERAGE_ONLY:!1},reason:`the deferred G-buffer lane runs on storage backends only`},{axis:`CLUSTER_FORWARD_AVAILABLE`,value:!0,when:{VISIBLE_SURFACE_AVAILABLE:!0,GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!1,COVERAGE_ONLY:!1},reason:`the deferred G-buffer lane resolves clustered lighting`},{axis:`VERTEX_COLOR_AVAILABLE`,value:!1,when:{VISIBLE_SURFACE_AVAILABLE:!0,GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!1,COVERAGE_ONLY:!1},reason:`CPU-direct G-buffer draws publish only the no-vertex-colour slice`},{axis:`TRANSMISSION_AVAILABLE`,value:!1,when:{VISIBLE_SURFACE_AVAILABLE:!0,GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!1,COVERAGE_ONLY:!1},reason:`transmission draws stay on the forward lane`},{axis:`REFLECTION_FALLBACK_AVAILABLE`,value:!1,when:{VISIBLE_SURFACE_AVAILABLE:!0,GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!1,COVERAGE_ONLY:!1},reason:`the reflection fallback is forward-only`},{axis:`LOD_DITHER`,value:!1,when:{GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!1,COVERAGE_ONLY:!1},reason:`LOD cross-fade coverage is read from the scene-index draw row (or the temporal entry)`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{COVERAGE_ONLY:!0},reason:`coverage-only passes never reach the directional receiver`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{ALPHA_MASK:!0},reason:`the simple receiver is requested for plain forward colour draws; masked draws stay general`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{VISIBLE_SURFACE_AVAILABLE:!0},reason:`visible-surface (gbuffer-resolve) variants keep the general receiver`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{TRANSMISSION_AVAILABLE:!0},reason:`transmission draws keep the general receiver (publication budget)`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{PROBE_BLEND_AVAILABLE:!0,LEAN_LIGHTING:!0},reason:`probe-blend draws retain full lighting on the simple receiver (publication budget)`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{STORAGE_BUFFER_AVAILABLE:!1},reason:`the no-storage lane keeps the general receiver (publication budget)`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{CLIPPING_PLANES:!0},reason:`discarding draws keep the general receiver (publication budget)`},{axis:`DIRECTIONAL_SHADOW_SIMPLE`,value:!1,when:{LOD_DITHER:!0},reason:`LOD cross-fade draws keep the general receiver (publication budget)`},...[{COVERAGE_ONLY:!0},{ALPHA_MASK:!0},{VISIBLE_SURFACE_AVAILABLE:!0},{TRANSMISSION_AVAILABLE:!0},{PROBE_BLEND_AVAILABLE:!0},{STORAGE_BUFFER_AVAILABLE:!1},{CLIPPING_PLANES:!0},{LOD_DITHER:!0}].map(e=>({axis:`LEAN_LIGHTING`,value:!1,when:e,reason:`lean lighting is published for plain storage-forward draws (publication budget)`})),...[[{GPU_DRIVEN_SCENE_INDEX_AVAILABLE:!1},`lean inputs are selected per GPU-driven batch`],[{STORAGE_BUFFER_AVAILABLE:!1},li],[{TRANSMISSION_AVAILABLE:!0},`transmission reads the object basis`],[{COVERAGE_ONLY:!0},`coverage programs keep the general inputs`],[{LOD_DITHER:!0},`LOD cross-fade draws keep the general inputs (publication budget)`]].map(([e,t])=>({axis:`STANDARD_LEAN_INPUTS`,value:!1,when:e,reason:t}))];function pi(e,t){if(!(e.axis in t))return!1;for(let[n,r]of Object.entries(e.when))if(t[n]!==r)return!1;return!0}function mi(e,t=fi){return e===void 0?[]:t.filter(t=>pi(t,e)&&e[t.axis]!==t.value)}function hi(e){return mi(e).length===0}var gi=new Map;function _i(e){return e===void 0||!e.includes(`STANDARD_LEAN_INPUTS=true`)||vi(e)?e:e.replace(`STANDARD_LEAN_INPUTS=true`,`STANDARD_LEAN_INPUTS=false`)}function vi(e){if(e===void 0||e===``)return!0;let t=gi.get(e);if(t===void 0){let n={};for(let t of e.split(`+`)){let e=t.indexOf(`=`);e>0&&(n[t.slice(0,e)]=t.slice(e+1)===`true`)}t=hi(n),gi.set(e,t)}return t}function I(e){return g(A({message:`Invalid shader program template`,reason:e,hint:`rebuild the template with the matching shader producer; do not supply compiled WGSL as a recipe`}))}function L(e){return typeof e!=`object`||!e?JSON.stringify(e):Array.isArray(e)?`[${e.map(L).join(`,`)}]`:`{${Object.entries(e).sort(([e],[t])=>e<t?-1:+(e>t)).map(([e,t])=>`${JSON.stringify(e)}:${L(t)}`).join(`,`)}}`}function yi(e){if(typeof e==`object`&&e&&!Object.isFrozen(e)){for(let t of Object.values(e))yi(t);Object.freeze(e)}}function R(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function bi(e){return!R(e)||typeof e.module!=`string`||!e.module||Object.keys(e).some(e=>![`module`,`bindings`,`forwardFog`,`gbuffer`,`sceneDepth`,`vertexEntry`,`fragmentEntry`,`moduleSlots`].includes(e))?!1:(e.bindings===void 0||t(e.bindings))&&(e.forwardFog===void 0||e.forwardFog===`height-vertex/1`)&&(e.gbuffer===void 0||e.gbuffer===`standard-gbuffer/2`)&&(e.sceneDepth===void 0||e.sceneDepth===`read-only`||e.sceneDepth===`before-pass`)&&(e.vertexEntry===void 0||typeof e.vertexEntry==`string`)&&(e.fragmentEntry===void 0||typeof e.fragmentEntry==`string`)&&(e.moduleSlots===void 0||R(e.moduleSlots)&&Object.values(e.moduleSlots).every(e=>typeof e==`string`))}function xi(e){return e===void 0||R(e)&&typeof e.vertex==`string`&&(e.fragment===void 0||typeof e.fragment==`string`)&&(e.colorFormats===void 0||Array.isArray(e.colorFormats)&&e.colorFormats.every(e=>typeof e==`string`))}function Si(e){return e===void 0?!0:!R(e)||Object.keys(e).some(e=>!Ci.has(e))?!1:(e.computeEntry===void 0||typeof e.computeEntry==`string`)&&(e.generatedParameters===void 0||typeof e.generatedParameters==`string`)&&(e.surfaceModule===void 0||typeof e.surfaceModule==`string`)&&(e.surfaceModel===void 0||a(e.surfaceModel))&&(e.defines===void 0||R(e.defines)&&Object.values(e.defines).every(e=>typeof e==`boolean`))&&xi(e.renderEntries)&&(e.dynamicOffsets===void 0||Array.isArray(e.dynamicOffsets)&&e.dynamicOffsets.every(e=>R(e)&&Number.isSafeInteger(e.group)&&Number(e.group)>=0&&Number.isSafeInteger(e.binding)&&Number(e.binding)>=0))}var Ci=new Set([`computeEntry`,`renderEntries`,`defines`,`generatedParameters`,`surfaceModel`,`surfaceModule`,`dynamicOffsets`]),wi=new Set([`schemaVersion`,`compilerProfile`,`source`,`imports`,`options`,`axes`,`engine`]);function Ti(e){for(let t=0;t<e.length;t++)if(!Object.hasOwn(e,t)||e[t]===void 0)throw Error(`Template arrays require dense JSON data`);if(Object.keys(e).some(t=>!/^(0|[1-9]\d*)$/.test(t)||Number(t)>=e.length))throw Error(`Template arrays cannot carry named properties`)}function Ei(e,t,n,r){if(typeof n!=`string`)throw Error(`Invalid template key`);let i=Object.getOwnPropertyDescriptor(t,n);if(i===void 0||!(`value`in i)||!i.enumerable)throw Error(`Invalid template property`);let a=Di(i.value,r);a!==void 0&&Object.defineProperty(e,n,{value:a,enumerable:!0,writable:!0,configurable:!0})}function Di(e,t=new Set){if(e===null||typeof e==`string`||typeof e==`boolean`||typeof e==`number`&&Number.isFinite(e))return e;if(e===void 0)return;if(typeof e!=`object`||t.has(e))throw Error(`Invalid template data`);let n=Object.getPrototypeOf(e);if(!Array.isArray(e)&&n!==Object.prototype&&n!==null)throw Error(`Invalid template object`);Array.isArray(e)&&Ti(e),t.add(e);let r=Array.isArray(e)?[]:Object.create(null);for(let n of Reflect.ownKeys(e))n===`length`&&Array.isArray(e)||Ei(r,e,n,t);return t.delete(e),r}function Oi(e){return Ai(e,new Map)}function ki(e){if(e!==void 0&&(!R(e)||Object.keys(e).some(e=>![`identifier`,`paramSchema`,`surfaceModule`,`program`,`pointShadows`].includes(e))||e.identifier!==void 0&&typeof e.identifier!=`string`||e.pointShadows!==void 0&&typeof e.pointShadows!=`boolean`||e.surfaceModule!==void 0&&typeof e.surfaceModule!=`string`||e.program!==void 0&&!bi(e.program)))return`invalid Engine source contract`;if(e!==void 0){if(!Array.isArray(e.paramSchema))return`Engine template requires its explicit parameter schema`;try{s(e.paramSchema)}catch{return`invalid Engine parameter schema`}}}function Ai(e,t){let n;try{n=Di(e)}catch{return I(`template is not serializable source data`)}return Mi(n,t)}function ji(e,t){if(!(t instanceof Map))return t;let n=e=>{let n=t.get(e);return n===void 0&&(n=Ni(e),t.set(e,n)),n};return{source:n(e.source),imports:Object.fromEntries(Object.entries(e.imports).map(([e,t])=>[e,n(t)]))}}function Mi(e,t){if(!R(e)||Object.keys(e).some(e=>!wi.has(e))||e.schemaVersion!==`shader-program-template/1`||!c(e.compilerProfile)||typeof e.source!=`string`||e.source.length===0||!R(e.imports)||!Object.values(e.imports).every(e=>typeof e==`string`)||!Array.isArray(e.axes)||!e.axes.every(e=>typeof e==`string`&&/^[A-Za-z_]\w*$/.test(e))||new Set(e.axes).size!==e.axes.length||!Si(e.options))return I(`unsupported version or invalid source, imports, compiler, axes or options`);let n=ki(e.engine);if(n!==void 0)return I(n);let r=e,i=r.options?.defines??{};if(r.axes.some(e=>Object.hasOwn(i,e)))return I(`a selectable axis cannot also be a fixed define`);let a=Ni(L({...r,axes:r.axes.slice().sort(),...ji(r,t)}));return yi(r),f(Object.freeze({identity:a,template:r}))}function z(e,t){let n=e.template.axes;if(Object.keys(t).length!==n.length||n.some(e=>!Object.hasOwn(t,e)||typeof t[e]!=`boolean`))return I(`selection must specify every declared axis exactly once`);let r=Object.freeze({...e.template.options?.defines,...t});if(!hi(t))return I(`unsupported shader feature combination`);let i=n.slice().sort().map(e=>`${e}=${t[e]}`).join(`+`);return f({key:i,defines:r})}function B(e,t){return L(e)===L(t)}function Ni(e){return _(h(new TextEncoder().encode(e)))}function Pi(e){let t=new Map,n=new Map,r=Object.create(null),i,a=e=>{let r=n.get(e)??Ni(e);n.set(e,r);let i=t.get(r);if(i!==void 0&&i!==e)throw Error(`Shader module digest conflict`);return t.set(r,e),r};try{for(let[t,o]of e){if(!t)return I(`program identifier cannot be empty`);let e=Ai(o,n);if(!e.ok)return e;let s=e.value.template;if(i??=s.compilerProfile,!B(i,s.compilerProfile))return I(`library compiler profiles differ`);r[t]={source:a(s.source),imports:Object.fromEntries(Object.entries(s.imports).map(([e,t])=>[e,a(t)])),axes:s.axes,...s.options===void 0?{}:{options:s.options},...s.engine===void 0?{}:{engine:s.engine}}}}catch(e){return I(String(e))}if(i===void 0)return I(`a template library must declare at least one program`);let o={schemaVersion:`shader-template-library/1`,compilerProfile:i,sources:Object.fromEntries(t),programs:r};return yi(o),f(o)}function Fi(e,t){return!(!e||!R(t)||Object.keys(t).some(e=>![`source`,`imports`,`axes`,`options`,`engine`].includes(e))||typeof t.source!=`string`||!R(t.imports))}function Ii(e,t){return typeof t==`string`&&/^[a-f0-9]{64}$/.test(e)&&Ni(t)===e}function Li(e){return R(e)&&e.schemaVersion===`shader-template-library/1`&&Object.keys(e).every(e=>[`schemaVersion`,`compilerProfile`,`sources`,`programs`].includes(e))&&c(e.compilerProfile)&&R(e.sources)&&R(e.programs)}function Ri(e){let t;try{t=Di(e)}catch{return I(`library is not serializable source data`)}if(!Li(t))return I(`invalid template library header or module table`);let n=new Map;for(let[e,r]of Object.entries(t.sources)){if(!Ii(e,r))return I(`template module digest does not match its UTF-8 source`);n.set(e,r)}return Hi(t,n)}function zi(e){let t=[e];for(;t.length>0;){let e=t.pop();for(let n of Object.values(e)){if(typeof n==`number`&&!Number.isFinite(n))return!1;typeof n==`object`&&n&&t.push(n)}Object.freeze(e)}return!0}async function Bi(e){if(!Li(e))return I(`invalid template library header or module table`);if(!zi(e))return I(`library contains non-finite JSON data`);let t=new Map;for(let[n,r]of Object.entries(e.sources)){if(typeof r!=`string`||!/^[a-f0-9]{64}$/.test(n))return I(`invalid template module digest or source`);t.set(n,r)}return await Vi(t)?Hi(e,t):I(`template module digest does not match its UTF-8 source`)}async function Vi(e){if(e.size===0)return!0;let t=new TextEncoder,n=[];try{for(let[r,i]of e)if(n.push(Ae(t.encode(i)).then(e=>_(e)===r)),!(n.length<16)){if(!(await Promise.all(n)).every(Boolean))return!1;n.length=0}return(await Promise.all(n)).every(Boolean)}catch{return!1}}function Hi(e,t){let n=new Set,r=new Map;for(let[i,a]of Object.entries(e.programs)){if(!Fi(i,a))return I(`invalid template program declaration`);let o=t.get(a.source);if(o===void 0)return I(`template references a missing source module`);n.add(a.source);let s=Object.create(null);for(let[e,r]of Object.entries(a.imports)){if(typeof r!=`string`)return I(`invalid template import reference`);let i=t.get(r);if(i===void 0)return I(`template import references a missing module`);n.add(r),s[e]=i}let c=Mi({...a,schemaVersion:`shader-program-template/1`,compilerProfile:e.compilerProfile,source:o,imports:s},{source:a.source,imports:a.imports});if(!c.ok)return c;r.set(i,c.value)}return r.size===0||n.size!==t.size?I(`empty library or unreferenced source module`):f(r)}function Ui(e){let t=new Map(e.map((e,t)=>[e,t])),n=e.map(()=>[]);for(let e of fi){let r=[...Object.entries(e.when),[e.axis,!e.value]],i=-1;for(let[e]of r){let n=t.get(e);if(n===void 0){i=-1;break}i=Math.max(i,n)}n[i]?.push(r)}return n}function Wi(e,t){for(let[n,r]of t)if(e[n]!==r)return!1;return!0}var Gi=class{constructor(e){this.axes=e,this.patterns=Ui(e)}axes;patterns;*rows(e,t){let{axes:n,patterns:r}=this,i={};function*a(o){let s=n[o];if(s===void 0){yield{...i};return}let c=Object.hasOwn(e,s)?e[s]:void 0,l=c===void 0?2:1;for(let e=0;e<l;e++)i[s]=c??(e===0?t:!t),r[o]?.some(e=>Wi(i,e))||(yield*a(o+1))}yield*a(0)}first(e,t){let n={},{axes:r,patterns:i}=this;function a(o){let s=r[o];if(s===void 0)return!0;let c=Object.hasOwn(e,s)?e[s]:void 0,l=c===void 0?2:1;for(let e=0;e<l;e++)if(n[s]=c??(e===0?t:!t),!i[o]?.some(e=>Wi(n,e))&&a(o+1))return!0;return!1}return a(0)?n:void 0}rejects(e){return this.patterns.some(t=>t.some(t=>Wi(e,t)))}},Ki=class{constructor(e){this.axes=e,this.publication=new Gi(e);let t={};for(let n of e)t[n]=!0;this.publication.rejects(t)||(this.allTrue=t)}axes;publication;keyOrder;allTrue;rows(e={}){return this.publication.rows(e,!0)}first(e){return this.publication.rejects(e)?void 0:this.publication.first(e,!0)}preferred(e,t){if(this.publication.rejects(e))return;this.keyOrder??=new Gi([...this.axes].sort());let n=this.keyOrder,r={...e},i,a=-1/0,o=this.allTrue;function s(e,t){if(e===o||t===o)return e===o;for(let r of n.axes)if(e[r]!==t[r])return e[r]===!1;return!1}function c(e,l){if(l<a)return;for(;e<t.length;e++){let[i,a,o]=t[e];if(n.axes.includes(i)&&!Object.hasOwn(r,i)){r[i]=a,c(e+1,l),r[i]=!a,c(e+1,l-o),delete r[i];return}}let u=o!==void 0&&n.axes.every(e=>r[e]!==!1)?o:n.rejects(r)?void 0:n.first(r,!1);u!==void 0&&(l>a||i===void 0||s(u,i))&&(i=u,a=l)}return c(0,0),i}};function*qi(e,t={}){yield*new Gi(e).rows(t,!0)}var Ji=`7.0.0`,Yi=`8.0.0`,V=new WeakSet,Xi=new WeakSet,Zi=new WeakMap,H=new WeakMap;function U(e){return V.has(e)}function Qi(e){return H.get(e)?.axes}function $i(e,t){return H.get(e)?.select(t)}function ea(e){return H.get(e)}function ta(e,t){return H.get(e)?.match(t)}function na(e,t,n){let r=H.get(e);if(r===void 0||Object.keys(t).some(e=>t[e]&&!r.axes.includes(e)))return;let i=r.domain().preferred(t,n);return i===void 0?void 0:r.variant(i)}function*ra(e,t,n){let r=H.get(e);if(r===void 0)for(let r of e.variants)r.defines[t]===n&&(yield r);else if(r.axes.includes(t))for(let e of r.domain().rows({[t]:n}))yield r.variant(e)}function ia(e){return Zi.get(e)?.prepare?.()??f(!0)}function aa(e,t){let n=Zi.get(t)?.read;if(!V.has(e)||n===void 0)return;let r=Object.freeze({...e.identifier===void 0?{}:{identifier:e.identifier},...e.role===void 0?{}:{role:e.role},...e.programContract===void 0?{}:{programContract:e.programContract},defines:t.defines,get hash(){return n().manifestEntry.hash},get wgsl(){return n().program.sourceReference.read()},get glsl(){return n().manifestEntry.glsl},get bindings(){return n().manifestEntry.bindings},get reflection(){return n().manifestEntry.reflection},get compilerProfile(){return n().manifestEntry.compilerProfile},get entryPoints(){return n().manifestEntry.entryPoints}});return V.add(r),v(r,()=>n().program.sourceReference),r}function W(e){return g(A({message:`Invalid shader template manifest`,reason:e,hint:`rebuild the source-template publication with the matching producer`}))}function G(e){return typeof e==`object`&&!!e&&!Array.isArray(e)}function oa(e){let t=Object.entries(e).sort(([e],[t])=>e<t?-1:+(e>t));return t.every(([,e])=>e)?``:t.map(([e,t])=>`${e}=${t}`).join(`+`)}function sa(e,t){if(t)return e.paramSchema===void 0;if(typeof e.paramSchema!=`string`)return!1;try{return Array.isArray(JSON.parse(e.paramSchema))}catch{return!1}}function ca(e,t,n){return e===void 0||G(e)&&e.programIdentity===t.identity&&e.selectionKey===n&&typeof e.sourceDigest==`string`&&/^[a-f0-9]{64}$/.test(e.sourceDigest)&&u(e.reflection)}function la(e){return G(e)&&e.schemaVersion===`7.0.0`&&Array.isArray(e.entries)&&Array.isArray(e.materialShaders)}function ua(e){if(!la(e))return W(`invalid version or row arrays`);let t=Ri(e.library);if(!t.ok)return t;let n=fa(e,t.value,!1);if(!n.ok)return n;let r=ga(n.value.preparedPrograms,t.value);if(!r.ok)return r;let i=_a(r.value,!1);return i.ok?pa(n.value,t.value,i.value):i}async function da(e){if(!la(e))return W(`invalid version or row arrays`);let t=await Bi(e.library);if(!t.ok)return t;let n=fa(e,t.value,!0);if(!n.ok)return n;let r=ga(n.value.preparedPrograms,t.value);if(!r.ok)return r;let i=new Map;for(let{artifact:e,digest:t}of r.value.values()){let n=e.manifestEntry.wgsl,r=i.get(t);if(r!==void 0&&r!==n)return W(`conflicting sources for one prepared program digest`);i.set(t,n)}if(!await Vi(i))return W(`invalid prepared program source digest`);let a=_a(r.value,!0);return a.ok?pa(n.value,t.value,a.value):a}function fa(t,n,i){let a=new Set,o=new Set,s=(t,i)=>{if(!G(t)||typeof t.identifier!=`string`||!t.identifier||typeof t.program!=`string`||!G(t.selection))return!1;let s=n.get(t.program);if(s===void 0)return!1;let c=z(s,t.selection);if(!c.ok)return!1;if(i){if(typeof t.sourcePath!=`string`||a.has(t.identifier)||!sa(t,s.template.engine!==void 0))return!1;a.add(t.identifier)}else{if(t.role!==void 0&&!r(t.role)||typeof t.hash!=`string`||!t.hash||o.has(t.hash)||!ca(t.preparedReflection,s,c.value.key)||t.programContract!==void 0&&!e(t.programContract))return!1;o.add(t.hash)}return!0};return!t.entries.every(e=>s(e,!1))||!t.materialShaders.every(e=>s(e,!0))?W(`missing, conflicting or illegal program selection`):f(i?t:structuredClone(t))}function pa(e,t,n){return va(e),f({wire:e,programs:t,preparedPrograms:n})}function ma(e,t){return G(e)&&typeof e.hash==`string`&&/^[a-f0-9]{8}$/.test(e.hash)&&typeof e.wgsl==`string`&&e.wgsl.length>0&&(e.glsl===void 0||typeof e.glsl==`string`)&&typeof e.bindings==`string`&&c(e.compilerProfile)&&B(e.compilerProfile,t.template.compilerProfile)&&u(e.reflection)&&(e.entryPoints===void 0||oe(e.entryPoints))}function ha(e,t){return G(e)&&ma(e.manifestEntry,t)&&typeof e.uvSetCount==`number`&&Number.isSafeInteger(e.uvSetCount)&&e.uvSetCount>=0&&(e.receipt===void 0||n(e.receipt))&&(e.forwardFog===void 0||e.forwardFog===`height-vertex/1`)}function ga(e,t){let n=new Map;if(e===void 0)return f(n);if(!Array.isArray(e))return W(`invalid prepared program list`);for(let r of e){if(!G(r)||typeof r.program!=`string`||!G(r.selection))return W(`invalid prepared program address`);let e=t.get(r.program);if(e===void 0||e.identity!==r.programIdentity||!ha(r.artifact,e))return W(`prepared program recipe or compiler artifact disagrees with its declaration`);let i=z(e,r.selection);if(!i.ok)return i;if(i.value.key!==r.selectionKey)return W(`prepared artifact belongs to a different variant selection`);let a=`${e.identity}:${r.selectionKey}`,o=r.artifact.manifestEntry;if(n.has(a)||typeof r.sourceDigest!=`string`||!/^[a-f0-9]{64}$/.test(r.sourceDigest)||o.sourceDigest!==void 0&&o.sourceDigest!==r.sourceDigest)return W(`duplicate prepared selection or invalid program source digest`);n.set(a,{artifact:r.artifact,digest:r.sourceDigest})}return f(n)}function _a(e,t){let n=new Map;for(let[r,{artifact:i,digest:a}]of e){let e=t?p.fromVerifiedUtf8(i.manifestEntry.wgsl,a):new p([i.manifestEntry.wgsl]);if(e.identity!==a)return W(`invalid prepared program source digest`);n.set(r,Object.freeze({artifact:i,source:e}))}return f(n)}function va(e){typeof e==`object`&&e&&!Object.isFrozen(e)&&(Object.values(e).forEach(va),Object.freeze(e))}function ya(e,t,n,r,i){let a,o=()=>(a===void 0&&(a=r(e,n).unwrap(),Xi.add(s)),a),s=Object.freeze({definesKey:t,defines:Object.freeze({...n}),get hash(){return o().manifestEntry.hash},get composedWgsl(){return o().program.sourceReference.read()},get sourceDigest(){return o().program.sourceReference.identity},get compilerProfile(){return o().manifestEntry.compilerProfile},get reflection(){return o().manifestEntry.reflection},get entryPoints(){return o().manifestEntry.entryPoints},get receipt(){return o().receipt},get forwardFog(){return o().forwardFog},get uvSetCount(){return o().uvSetCount}});return V.add(s),Zi.set(s,{read:o,...i===void 0?{}:{prepare:()=>a===void 0?i(e,n):f(!0)}}),v(s,()=>o().program.sourceReference),s}function ba(e,t,n){return{entries:e.wire.entries.map(n=>{let r,i=n.preparedReflection,a=i===void 0?void 0:e.programs.get(n.program)?.template.compilerProfile,o=()=>{if(r===void 0){let e=t(n.program,n.selection).unwrap();i!==void 0&&i.sourceDigest!==e.program.sourceReference.identity&&W(`the selected source disagrees with its published reflection`).unwrap(),r=e}return r},s=Object.freeze({hash:n.hash,identifier:n.identifier,...n.role===void 0?{}:{role:n.role},defines:n.selection,...n.programContract===void 0?{}:{programContract:n.programContract},get wgsl(){return o().program.sourceReference.read()},get sourceDigest(){return i?.sourceDigest??o().program.sourceReference.identity},get glsl(){return o().manifestEntry.glsl},get bindings(){return o().manifestEntry.bindings},get reflection(){return i?.reflection??o().manifestEntry.reflection},get compilerProfile(){return a??o().manifestEntry.compilerProfile},get entryPoints(){return o().manifestEntry.entryPoints}});return V.add(s),v(s,()=>o().program.sourceReference),s}),materialShaders:e.wire.materialShaders.map(r=>{let i=e.programs.get(r.program);if(i===void 0)throw Error(`Admitted template program is missing`);let a=i.template.engine?.paramSchema,o=r.paramSchema;if(o===void 0&&a===void 0)throw Error(`Admitted material schema is missing`);let s=i.template.axes,c,l=()=>c??=new Ki(s),u=new Map,d=e=>{let i=oa(e),a=u.get(i);return a===void 0&&(a=ya(r.program,i,e,t,n),u.set(i,a)),a},f=e=>z(i,e).ok?d(e):void 0,p=f(r.selection);if(p===void 0)throw Error(`Admitted template default selection is missing`);let m,h=Object.freeze({identifier:r.identifier,sourcePath:r.sourcePath,get paramSchema(){return o??=JSON.stringify(a),o},get composedWgsl(){return p.composedWgsl},get sourceDigest(){return p.sourceDigest},get hash(){return p.hash},get compilerProfile(){return p.compilerProfile},get reflection(){return p.reflection},get entryPoints(){return p.entryPoints},get receipt(){return p.receipt},get forwardFog(){return p.forwardFog},get uvSetCount(){return p.uvSetCount},get variants(){return m===void 0?s.length===0?(m=Object.freeze([]),m):(m=Object.freeze(Array.from(l().rows(),d)),m):m}});return V.add(h),v(h,()=>Te(p)),H.set(h,{axes:s,program:r.program,engineSchema:a,offersPointShadows:i.template.engine?.pointShadows===!0,domain:l,variant:d,prepared:()=>[...u.values()].filter(e=>Xi.has(e)),match(e){if(Object.entries(e).some(([e,t])=>!s.includes(e)&&t))return;let t=l().first(e);return t===void 0?void 0:d(t)},select(e){let t=u.get(e);if(t!==void 0)return t;let n={};if(e===``)s.forEach(e=>{n[e]=!0});else for(let t of e.split(`+`)){let e=/^([A-Za-z_]\w*)=(true|false)$/.exec(t);if(e===null||e[1]===void 0||Object.hasOwn(n,e[1]))return;n[e[1]]=e[2]===`true`}return oa(n)===e?f(n):void 0}}),h})}}function xa(e){return H.get(e)?.offersPointShadows===!0}function Sa(e){return H.get(e)?.prepared()??[e,...e.variants].filter(we)}function Ca(e,t){if(Qi(e)!==void 0)return $i(e,t);let n=Ta.get(e);return n===void 0?e.variants.find(e=>e.definesKey===t):n.byKey.get(t)}function wa(e,t){if(Qi(e)!==void 0)return ta(e,t);let n=Object.entries(t);return e.variants.find(({defines:e})=>n.every(([t,n])=>(e[t]??!1)===n))}var Ta=new WeakMap,Ea={axes:Object.freeze([]),byKey:new Map};function Da(e){let t=new Set;for(let n of e.variants)for(let e of Object.keys(n.defines))t.add(e);return[...t]}function Oa(e){for(let t of e.variants)Object.freeze(t.defines),Object.freeze(t);if(Object.freeze(e.variants),Object.freeze(e),e.variants.length===0){Ta.set(e,Ea);return}let t=new Map;for(let n of e.variants)t.has(n.definesKey)||t.set(n.definesKey,n);Ta.set(e,{axes:Object.freeze(Da(e)),byKey:t})}function ka(e){return(Qi(e)?.length??e.variants.length)>0}function Aa(e){return Qi(e)??Ta.get(e)?.axes??Da(e)}function ja(e){if(e===void 0)return;if(!Array.isArray(e)||e.length===0)throw Error(`ShaderRegistry: empty material variant family`);let t=new Set,n,r=e.map(e=>{if(typeof e!=`object`||!e||typeof e.identifier!=`string`||e.identifier.length===0||e.defines===null||typeof e.defines!=`object`||Array.isArray(e.defines))throw Error(`ShaderRegistry: invalid material variant reference`);let r=Object.entries(e.defines).sort(([e],[t])=>e<t?-1:+(e>t));if(r.length===0||r.some(([e,t])=>!/^[A-Z][A-Z0-9_]*$/.test(e)||typeof t!=`boolean`))throw Error(`ShaderRegistry: invalid material variant axes`);let i=JSON.stringify(r.map(([e])=>e));n??=i;let a=JSON.stringify(r);if(i!==n||t.has(a))throw Error(`ShaderRegistry: inconsistent or duplicate material variant axes`);return t.add(a),Object.freeze({identifier:e.identifier,defines:Object.freeze(Object.fromEntries(r))})});return Object.freeze(r.sort((e,t)=>JSON.stringify(e.defines).localeCompare(JSON.stringify(t.defines))))}var Ma=new WeakSet;function Na(e){return Ma.has(e)}function Pa(e,t,n){let r=n.map(({defines:e,resolve:t})=>{let n,r=()=>n??=t(),i=()=>r().read(),a=Object.entries(e).sort(([e],[t])=>e.localeCompare(t)),o={defines:Object.freeze(Object.fromEntries(a)),definesKey:a.every(([,e])=>e)?``:a.map(([e,t])=>`${e}=${t}`).join(`+`),get composedWgsl(){return i().read()},get receipt(){return r().receipt},get entryPoints(){return r().entryPoints},get forwardFog(){return r().forwardFog}};return v(o,i),Object.freeze(o)}),i=r[0];if(i===void 0)throw Error(`ShaderRegistry: empty material variant family`);let a=Object.freeze({identifier:e,sourcePath:e,paramSchema:JSON.stringify(t),variants:Object.freeze(r),get composedWgsl(){return i.composedWgsl}});return Oa(a),Ma.add(a),a}var Fa=Symbol(`packed material variant source`);function Ia(e){return e[Fa]}function La(e,t,n){let r,i=t.map(e=>{let t=n(e.identifier),i=JSON.stringify(t.paramSchema);if(r??=i,r!==i)throw Error(`ShaderRegistry: material variant family has conflicting parameter schemas`);let a=Object.entries(e.defines),o=a.every(([,e])=>e)?``:a.map(([e,t])=>`${e}=${t}`).join(`+`),s={...t.forwardFog===void 0?{}:{forwardFog:t.forwardFog},definesKey:o,defines:e.defines,[Fa]:e.identifier,get composedWgsl(){return t.read().read()},...t.receipt===void 0?{}:{receipt:t.receipt},...t.entryPoints===void 0?{}:{entryPoints:t.entryPoints}};return v(s,t.read,t.prepared),Object.freeze(s)}),a=i.find(e=>e.definesKey===``)??i[0];if(a===void 0)throw Error(`ShaderRegistry: empty material variant family`);let o={identifier:e,sourcePath:e,paramSchema:r??`[]`,get composedWgsl(){return a.composedWgsl},variants:Object.freeze(i)};return v(o,()=>Re(a),()=>we(a)),Oa(o),o}function Ra(e){let t=globalThis.requestIdleCallback;return typeof t==`function`?Ba(t,e):za(e())}function za(e){return e.catch(()=>``)}function Ba(e,t){return new Promise(n=>{e.call(globalThis,()=>{t().then(n,()=>n(``))},{timeout:3e3})})}async function Va(e){let t=new Uint8Array(e.byteLength);return t.set(e),`wire:${_(await Ae(t))}`}function Ha(e){let t=new Set;for(let n of U(e)?[]:e.variants){let r=So(n.defines);if(n.definesKey!==r||t.has(n.definesKey))return A({message:`ShaderRegistry: material shader variants contain a duplicate or non-canonical key`,hint:`each variant definesKey must be the exact sorted key derived from defines`,reason:`invalid material shader variant key '${n.definesKey}' for ${e.identifier}`});t.add(n.definesKey)}}function K(e){return e instanceof Error?e.message:String(e)}function Ua(e){return typeof e==`object`&&e&&`schemaVersion`in e?e.schemaVersion:void 0}function Wa(e,t){return t===void 0?Ka(e):Ga(t)}function Ga(e){return()=>Va(e)}function Ka(e){return()=>qa(e)}async function qa(e){let t=h.create(),n=new Uint16Array(Math.min(131072,e.length)),r=new Uint8Array(n.buffer),i=new Uint8Array(1);for(let a=0;a<e.length;a+=n.length){let o=Math.min(n.length,e.length-a);i[0]=0;for(let t=0;t<o;t++){let s=e.charCodeAt(a+t);if(s>127){for(i[0]=1,n.set(r.subarray(0,t));t<o;t++)n[t]=e.charCodeAt(a+t);break}r[t]=s}t.update(i),t.update(await Ae(r.subarray(0,o*(i[0]===0?1:2))))}return`text:chunks:${_(t.digest())}`}function Ja(e){if(typeof e==`object`&&e&&ae(e))return e;let t=structuredClone(e),n=e=>{if(typeof e==`object`&&e&&!Object.isFrozen(e)){Object.freeze(e);for(let t of Object.values(e))n(t)}};return n(t),t}var Ya=new Map,Xa=new FinalizationRegistry(({url:e,reference:t})=>{Ya.get(e)===t&&Ya.delete(e)}),Za=`forgeax::`,Qa=Object.freeze({seed:`forgeax_depth_pyramid::seed`,reduce:`forgeax_depth_pyramid::reduce`}),$a=Object.freeze({trace:`forgeax_ssr::trace`});function q(e,t={}){if(typeof globalThis>`u`)return;let n=globalThis,r=n.__forgeaxShaderManifest,i=Date.now();n.__forgeaxShaderManifest={name:e,startedAt:i,previousElapsedMs:r===void 0?0:i-r.startedAt,...t}}function eo(e,t){if(e.sourceReference!==void 0&&!p.is(e.sourceReference))throw Error(`ShaderRegistry: unadmitted source reference`);if(e.sourceReference===void 0)return new p([t]);if(!e.sourceReference.matches(t))throw Error(`ShaderRegistry: source reference does not match material source`);return e.sourceReference}var to=class e{#e;#t;#n;#r;#i=new Map;#a=new Map;#o=new Map;#s=new Set;#c=0;#l=0;#u=0;#d={};#f;#p;#m=new Map;#h=new Map;#g=new Map;#_=new Map;#v=new re;#y;#b=new Map;#x=!1;#S=0;constructor(e){this.#e=e.device,this.#t=e.programCompiler,this.#r=e.prepareProgramCompiler,this.#f=e.manifestUrl,this.#p=e.readText}forkForDevice(t){let n=new e({device:t,...this.#t===void 0?{}:{programCompiler:this.#t},...this.#r===void 0?{}:{prepareProgramCompiler:this.#r},manifestUrl:this.#f,...this.#p===void 0?{}:{readText:this.#p}});n.#a=this.#a,n.#o=this.#o;for(let[e,t]of this.#i)n.#i.set(e,t);n.#x=this.#x;let r=this.#y?.template;n.#y=r===void 0?this.#y:n.#O(r,this.#y?.cooked);for(let[e,t]of this.#g)n.#g.set(e,t);for(let[e,t]of this.#_)n.#_.set(e,t);return n.#S=this.#S,n}shaderTemplateSources(){return this.#y?.template?.wire.library.sources}async#C(e){let t,n;q(`shader-manifest-fetch-start`,{url:e});try{if(this.#p!==void 0)t=await this.#p(e);else{let r=await fetch(e);if(q(`shader-manifest-response`,{url:e,status:r.status,responseUrl:r.url}),!r.ok)return q(`shader-manifest-http-failed`,{url:e,status:r.status,responseUrl:r.url,error:`HTTP ${r.status} ${r.statusText}`}),g(A({message:`ShaderRegistry: manifest request returned HTTP ${r.status}`,hint:`verify the dev manifest middleware or production manifest asset is reachable`,reason:`${r.statusText||`HTTP error`} at ${e}`}));n=new Uint8Array(await r.arrayBuffer());let i=await ue(n);if(!i.ok)throw Error(`shader manifest decode failed: ${i.error.code}`);t=i.value}}catch(t){return q(`shader-manifest-fetch-failed`,{url:e,error:K(t)}),g(A({message:`ShaderRegistry: failed to fetch manifest at ${e}`,hint:`verify manifest URL is reachable; check bundler emitFile output path`,reason:K(t)}))}return f({raw:t,wire:n})}async#w(e){if(this.#t!==void 0)return f(this.#t);if(this.#n!==void 0)return this.#n;let t=this.#r??e;if(t===void 0)return g(A({message:`The portable shader program compiler is unavailable`,hint:`supply the runtime host program compiler before loading a source publication`}));let n=Promise.resolve().then(t).then(e=>(e.ok&&(this.#t??=e.value),e)).catch(e=>g(e instanceof k?e:A({message:`Shader program compiler initialization failed`,hint:`repair the runtime host compiler service before loading a source publication`,reason:String(e)}))).finally(()=>{this.#n===n&&(this.#n=void 0)});return this.#n=n,n}async initializeMaterialTemplateCompiler(e){let t=await this.#w(e);return t.ok?f(void 0):t}async prepareMaterialTemplate(e,t){let n=await this.#w(t);return n.ok?this.prepareMaterialTemplateFromInitializedCompiler(e):n}prepareMaterialTemplateFromInitializedCompiler(e){if(this.#t?.prepareMaterial===void 0)return g(A({message:`The portable compiler cannot prepare Pack material templates`,hint:`use the material compiler supplied by the current runtime host`}));let t=this.#t.prepareMaterial(e);if(!t.ok||t.value.selectAddress===void 0)return t;let n=t.value.selectAddress.bind(t.value);return f({select:t.value.select.bind(t.value),selectAddress:(e,t)=>{this.#d[t]??={requests:0,completed:0,unavailable:0,failures:0,compileMs:0};let r=this.#d[t];r.requests++;let i=de(),a=n(e,t);return r.compileMs+=de()-i,a.ok?a.value===void 0?r.unavailable++:r.completed++:r.failures++,a}})}async#T(e){let t=await da(e);if(!t.ok)return t;let n=await this.#w();if(!n.ok)return n;if(!B(n.value.profile,t.value.wire.library.compilerProfile))return g(A({message:`Template manifest requires its matching portable compiler`,hint:`supply the runtime host program compiler before loading this publication`}));for(let[e,n]of t.value.programs){let t=this.#i.get(e);if(t!==void 0&&t.identity!==n.identity)return g(A({message:`Conflicting shader template: ${e}`,hint:`replace the owning publication atomically`}))}return t}async#E(e){try{if(Ua(e)!==`6.0.0`)throw Error(`The cooked section must be a packed shader publication`);return io(await $e(e))}catch(e){return g(A({message:`Project shader manifest contains an invalid cooked section`,hint:`rebuild the cooked material publication with the matching producer`,reason:K(e)}))}}async#D(e,t,n){let r=n===`8.0.0`?t:void 0,i;if(r!==void 0){let e=await this.#E(r.cooked);if(!e.ok)return e;i=e.value}let a=await this.#T(r?r.templates:t);if(!a.ok)return a;let o=a.value;if(i!==void 0&&(o.wire.entries.some(({hash:e})=>i.entries.has(e))||o.wire.materialShaders.some(({identifier:e})=>i.materials.has(e))))return g(A({message:`Project shader manifest contains conflicting template and cooked rows`,hint:`give each shader entry and material identifier one publication owner`}));let s=this.#O(o,i);for(let[e,t]of o.programs)this.#i.set(e,t);return this.#k(e,s)}#O(e,t){let{entries:n,materialShaders:r}=ba(e,(e,t)=>this.resolveProgramTemplate(e,t),(e,t)=>this.prepareProgramTemplate(e,t));return{template:e,...t===void 0?{}:{cooked:t},entries:new Map([...n.map(e=>[e.hash,e]),...t?.entries??[]]),materials:new Map([...r.map(e=>[e.identifier,e]),...t?.materials??[]]),publicationEntryCount:n.length+(t?.publicationEntryCount??0)}}#k(e,t){return this.#y=t,this.#b.clear(),this.#x=!0,q(`shader-manifest-validated`,{url:e,status:200,entryCount:t.publicationEntryCount,materialShaderCount:t.materials.size}),f(void 0)}async loadManifest(){if(this.#x)return f(void 0);if(this.#f===void 0)return this.#x=!0,f(void 0);let e=await this.#C(this.#f);if(!e.ok)return g(e.error);let{raw:t,wire:n}=e.value,r=this.#f,i=Ya.get(r)?.deref();if(i!==void 0){let e;try{e=await(n===void 0?qa(t):Va(n))}catch(e){return g(A({message:`ShaderRegistry: manifest content digest failed`,hint:`verify the host crypto service is available`,reason:K(e)}))}await i.textDigest!==e&&(i=void 0)}if(i===void 0){let e;try{e=JSON.parse(t)}catch(e){return q(`shader-manifest-json-failed`,{url:this.#f,error:K(e)}),g(A({message:`ShaderRegistry: manifest JSON parse failed`,hint:`manifest.json must be valid JSON; rebuild the project shader manifest with its configured producer`,reason:K(e)}))}let a=Ua(e);if(a===`8.0.0`||a===`7.0.0`)return this.#D(r,e,a);try{e=await $e(e)}catch(e){return q(`shader-manifest-publication-failed`,{url:this.#f,error:K(e)}),g(A({message:`ShaderRegistry: shader source publication is invalid`,hint:`rebuild the shader manifest with the matching Engine producer`,reason:K(e)}))}let o=io(e);if(!o.ok)return g(o.error);i={...o.value,textDigest:Ra(Wa(t,n))};let s=new WeakRef(i);Ya.set(r,s),Xa.register(i,{url:r,reference:s})}return this.#k(r,i)}entries(){return(this.#y?.entries??no).values()}get(e){let t=this.#m.get(e);if(t!==void 0)return f(t);let n=this.#y?.entries.get(e);if(n===void 0)return g(j({hash:e,hint:`verify manifest.json contains the expected hash; rerun build to regenerate manifest`}));if(this.#e===void 0)return g(new se({code:`rhi-not-available`,expected:`a device-bound ShaderRegistry to create GPU modules`,hint:`use forkForDevice in the rendering realm; source realms only read shader metadata`}));let r;try{r=this.shaderSource(Le(n))}catch(e){return e instanceof se||e instanceof k?g(e):g(new se({code:`limit-exceeded`,expected:`shader source admission capacity`,hint:String(e)}))}let i=this.#e.createShaderModule(r.descriptor(e));return i.ok&&this.#m.set(e,i.value),i}sourceInspection(){return{logicalBytes:this.#S,sources:this.#_.size,programs:this.#g.size,schemas:this.#v.stats().projections}}programTemplate(e){return this.#i.get(e)?.template}installProgramTemplate(e,t){if(e.length===0)return g(A({message:`Shader template requires a nonempty identifier`,hint:`publish the source module or material program identity`}));let n=Oi(t);if(!n.ok)return n;let r=this.#i.get(e);return r!==void 0&&r.identity!==n.value.identity?g(A({message:`Conflicting shader template: ${e}`,hint:`replace the publication atomically rather than overwriting a live program identity`})):(this.#i.set(e,r??n.value),f(void 0))}installProgramTemplates(e){let t=Ri(e);if(!t.ok)return t;for(let[e,n]of t.value){let t=this.#i.get(e);if(t!==void 0&&t.identity!==n.identity)return g(A({message:`Conflicting shader template: ${e}`,hint:`replace the whole owning publication before installing new source`}))}for(let[e,n]of t.value)this.#i.has(e)||this.#i.set(e,n);return f(void 0)}#A(e,t,n,r){let i=this.#i.get(e);if(i===void 0)return g(j({hash:e,hint:`load the template publication before selecting a program`}));let a=z(i,t);if(!a.ok)return a;let o=this.#t;if(o===void 0||!B(o.profile,i.template.compilerProfile))return g(A({message:`Shader template compiler is unavailable or mismatched: ${e}`,hint:`initialize the matching portable program compiler in the runtime host before source selection`}));let s=n===void 0?void 0:wn(n,i.template.engine?.paramSchema??[]),c=r===!0?{...a.value.defines,...s,FORWARD_SCREEN_SHADOW_RECEIVER:!0}:s===void 0?a.value.defines:{...a.value.defines,...s},l=s===void 0?``:`:surface:${Object.values(s).map(Number).join(``)}`,u=r===!0?`:forward-screen-shadow`:``;return f({admitted:i,compiler:o,selected:{...a.value,defines:c},key:`${i.identity}:${a.value.key}${l}${u}`})}prepareProgramTemplate(e,t,n,r,i){let a=this.#A(e,t,n,r);if(!a.ok)return a;let{admitted:o,compiler:s,selected:c,key:l}=a.value,u=s.compileAsync;if(u===void 0||this.#a.has(l)||this.#y?.template?.preparedPrograms.has(l)===!0)return f(!0);let d=this.#o.get(l);if(d!==void 0)return d.error===void 0?(i?.(d.completion),f(!1)):g(d.error);let p={completion:(async()=>u.call(s,o.template,c.defines))().then(e=>e.ok?(this.#j(l,e.value),this.#o.delete(l),f(void 0)):(p.error=e.error,e)).catch(t=>(this.#o.delete(l),g(new k({code:`shader-compile-failed`,expected:`the selected program task completes in the current executor`,message:`Shader template preparation failed: ${e}`,hint:`retry with the current task executor and shader publication (${String(t)})`}))))};return this.#o.set(l,p),i?.(p.completion),f(!1)}pendingTemplatePreparations(){let e=[...this.#o.values()].filter(e=>e.error===void 0).map(e=>e.completion);return e.length===0?void 0:Promise.all(e).then(e=>e.find(e=>!e.ok)??f(void 0))}resolveProgramTemplate(e,t,n,r){this.#c++;let i=this.#A(e,t,n,r);if(!i.ok)return i;let{admitted:a,compiler:o,selected:s,key:c}=i.value,l=this.#a.get(c);if(l!==void 0){this.#l++,this.shaderSource(l.program.sourceReference);let e=this.#g.get(l.program.sourceReference.identity);return this.#g.set(l.program.sourceReference.identity,e===void 0?l.program:Jr(F(e,l.program.entryPoints),l.program.forwardFog)),f(l)}let u=this.#o.get(c);if(u!==void 0)return g(u.error??j({hash:e,hint:`shader preparation is pending. Await the selected program before requesting its source`}));let d=this.#y?.template?.preparedPrograms.get(c);if(d!==void 0)return f(this.#j(c,d.artifact,d.source));let p=de(),m=o.compile(a.template,s.defines);return this.#u+=de()-p,m.ok?f(this.#j(c,m.value)):m}selectStandardSurfaceProgram(e,t,n,r,i){let a=this.#y,o=a?.materials.get(e),s=a?.template?.wire.materialShaders.find(t=>t.identifier===e),c=o===void 0?void 0:Ca(o,t);if(s===void 0||c===void 0)return f(void 0);let l=this.prepareProgramTemplate(s.program,c.defines,n,r,i);return l.ok?l.value?this.resolveProgramTemplate(s.program,c.defines,n,r):f(`pending`):l}#j(e,t,n){let r=n===void 0?structuredClone(t.manifestEntry):t.manifestEntry,i=n===void 0?structuredClone(t.receipt):t.receipt;Do(r),i!==void 0&&Do(i);let a=this.materialProgram(n??r.wgsl,r.entryPoints,t.forwardFog??i?.forwardFog),o=Object.freeze({manifestEntry:r,program:a,uvSetCount:t.uvSetCount,...a.forwardFog===void 0?{}:{forwardFog:a.forwardFog},...i===void 0?{}:{receipt:i}});return this.#a.set(e,o),o}preparedSurfaceSourceRows(e,t){let n=this.#y?.materials.get(e),r=n===void 0?void 0:ea(n),i=r===void 0?void 0:this.#i.get(r.program);if(i===void 0)return[];let a=`${i.identity}:`,o=[];for(let[e,n]of this.#a){if(!e.startsWith(a))continue;let r=e.slice(a.length);if(!r.includes(`:surface:`)&&!r.endsWith(`:forward-screen-shadow`)||!n.program.sourceReference.matches(t))continue;let{wgsl:i,defines:s,bindings:c,glsl:l,...u}=n.manifestEntry;o.push({...u,definesKey:r,defines:{...s},composedWgsl:i,sourceDigest:n.program.sourceReference.identity,...n.receipt===void 0?{}:{receipt:n.receipt}})}return o}programTemplateInspection(e){let t=e?.includePrograms?new Map([...this.#i].map(([e,t])=>[t.identity,e])):void 0;return{templates:this.#i.size,selections:this.#a.size,requests:this.#c,cacheHits:this.#l,compileMs:this.#u,sourceMaterialCompiles:Object.fromEntries(Object.entries(this.#d).map(([e,t])=>[e,{...t}])),...t===void 0?{}:{programs:[...this.#a.keys()].map(e=>{let n=e.indexOf(`:`),r=e.slice(0,n);return{identifier:t.get(r)??r,definesKey:e.slice(n+1)}})}}}shaderSource(e){if(typeof e!=`string`&&!p.is(e))throw Error(`ShaderRegistry: unadmitted source reference`);let t=typeof e==`string`?new p([e]):e,n=this.#_.get(t.identity);return n===void 0?(this.#_.set(t.identity,t),this.#S+=t.length*2,t):n}materialProgram(e,t,n){let r=this.shaderSource(e),i=this.#g.get(r.identity),a=Jr(i===void 0?ri(r,t):F(i,t),n);return a!==i&&this.#g.set(r.identity,a),a}installMaterialArtifact(e,t,n){if(t.entryPoints!==void 0&&!oe(t.entryPoints))throw Error(`ShaderRegistry: invalid shader entry read contract`);if(this.#h.has(e))throw Error(`ShaderRegistry: material shader identifier '${e}' already registered; same-name re-register is forbidden (AGENTS.md "explicit registration" + Inspector "fail-fast no overwrite" pattern). Use findMaterialArtifact to read back the existing entry.`);let r=this.#M(e,t,n);this.#h.set(e,{kind:`ready`,publication:r})}installMaterialManifestTemplate(e,t){let n=this.#y?.materials.get(e),r=n===void 0?void 0:ea(n),i=n===void 0?void 0:Ca(n,t);return r===void 0||n===void 0||i===void 0?g(A({message:`Material shader '${e}' has no native selection '${t}'`,hint:`publish the material template and its exact feature selection`})):this.installMaterialArtifactTemplate(e,r.program,i.defines,r.engineSchema??JSON.parse(n.paramSchema))}installMaterialArtifactTemplate(e,t,n,r){if(this.#h.has(e))return g(A({message:`Material shader '${e}' is already registered`,hint:`keep one immutable publication per material program key`}));let i=this.#i.get(t);if(i===void 0)return g(j({hash:t,hint:`admit the template library before its materials`}));let a=z(i,n);if(!a.ok)return a;if(i.template.engine!==void 0&&r!==i.template.engine.paramSchema&&JSON.stringify(r)!==JSON.stringify(i.template.engine.paramSchema))return g(A({message:`Material shader '${e}' conflicts with its template schema`,hint:`use the parameter schema owned by the template producer`}));let o;try{o=this.#v.admit({ownerId:e,revision:1,schema:r})}catch(t){return g(A({message:`Material shader '${e}' has an invalid parameter schema`,reason:t instanceof Error?t.message:String(t),hint:`repair the material parameter contract before publication`}))}return this.#h.set(e,{kind:`template`,template:i,program:t,selection:Object.freeze({...n}),paramSchemaProjection:o}),f(void 0)}#M(e,t,r,i){if(t.forwardFog!==void 0&&t.forwardFog!==`height-vertex/1`)throw TypeError(`Unsupported Forward fog contract`);let{source:a,paramSchema:o,receipt:s}=t,c=eo(t,a),l=s===void 0?void 0:Ja(s);if(l!==void 0&&!n(l))throw Error(`ShaderRegistry: material shader '${e}' carries an invalid ABI receipt; re-publish the producer reflection facts before registration`);let u=this.#v.admit({ownerId:e,revision:1,schema:o}),d=this.#g.get(c.identity)??i??(r===void 0?void 0:r.#g.get(c.identity)),p=t.entryPoints??l?.entryPoints,m=d===void 0?ri(this.shaderSource(t.sourceReference??a),p):F(d,p);if(t.entryPoints!==void 0&&l?.entryPoints!==void 0&&(m=F(m,l.entryPoints)),m=Jr(m,t.forwardFog??l?.forwardFog),!e.startsWith(`forgeax::`)){let t=u.derivedInterface.textureFieldNames,n=m.sampledUserTextureFields.filter(e=>!t.has(e));if(n.length>0)throw Error(`ShaderRegistry: material shader '${e}' samples texture(s) [${n.join(`, `)}] in its WGSL but its paramSchema does not declare them as texture entries. Add { name: '${n[0]}', type: 'texture2d' } (and any others listed) to the paramSchema, or the engine would silently bind the default white texture (charter P3 explicit failure; see docs/handover/2026-06-19-blending-transparency-regression-bisect.md).`)}return this.shaderSource(m.sourceReference),this.#g.set(c.identity,m),Object.freeze(f(Object.freeze({get source(){return m.source},program:m,paramSchema:u.schema,paramSchemaProjection:u,...t.variantReferences===void 0?{}:{variantReferences:ja(t.variantReferences)},...l===void 0?{}:{receipt:l},...m.forwardFog===void 0?{}:{forwardFog:m.forwardFog}})))}#N(e,t){let n=new Set(t.map(([e])=>e));for(let[r]of t){let t=e.#h.get(r),i=t?.kind===`bytes`?t.variantReferences:t?.kind===`ready`?t.publication.value.variantReferences:void 0;for(let e of i??[])if(!n.has(e.identifier)&&!this.#h.has(e.identifier))throw Error(`ShaderRegistry: missing material variant program '${e.identifier}'`);i!==void 0&&La(r,i,t=>e.#h.has(t)?e.#R(t):this.#R(t))}}#P(e,t){let n=t.kind===`ready`?t.publication.value.paramSchema:t.paramSchemaProjection.schema,r=t.kind===`ready`?t.publication.value.program:t.kind===`bytes`?t.owner.program:void 0;if(t.kind===`template`){let e=this.#i.get(t.program);if(e!==void 0&&e.identity!==t.template.identity)throw Error(`ShaderRegistry: conflicting material template '${t.program}'`)}let i=this.#v.get(e,1),a=r===void 0?void 0:this.#g.get(r.sourceReference.identity);if(a?.entryPoints!==void 0&&F(a,r?.entryPoints),i!==void 0&&JSON.stringify(i.schema)!==JSON.stringify(n))throw Error(`ShaderRegistry: ${e}@1 reused with different schema content`)}installMaterialArtifactsFrom(e,t){let n=t===void 0?[...e.#h]:t.map(t=>{let n=e.#h.get(t);if(n===void 0)throw Error(`ShaderRegistry: missing material shader '${t}'`);return[t,n]}),r=new Set;this.#N(e,n);for(let[e,t]of n){if(r.has(e)||this.#h.has(e))throw Error(`ShaderRegistry: material shader identifier '${e}' already registered`);r.add(e),this.#P(e,t)}for(let[t,r]of n){let n=r.kind===`ready`?r.publication.value.paramSchema:r.paramSchemaProjection.schema,i=this.#v.admit({ownerId:t,revision:1,schema:n});if(r.kind!==`ready`){r.kind===`template`&&(this.#i.set(r.program,r.template),this.#t??=e.#t),this.#h.set(t,{...r,paramSchemaProjection:i});continue}let a=r.publication.value,o=this.#g.get(a.program.sourceReference.identity),s=Jr(F(o?.entryPoints===void 0&&a.program.entryPoints!==void 0?a.program:o??a.program,a.program.entryPoints),a.program.forwardFog);this.shaderSource(s.sourceReference),this.#g.set(s.sourceReference.identity,s),this.#h.set(t,{kind:`ready`,...r.digest===void 0?{}:{digest:r.digest},...r.sourceBacked===void 0?{}:{sourceBacked:!0},...r.recipe===void 0?{}:{recipe:r.recipe},...r.templateVariants===void 0?{}:{templateVariants:r.templateVariants},publication:Object.freeze(f(Object.freeze({...a,get source(){return s.source},program:s,paramSchema:i.schema,paramSchemaProjection:i})))})}}validateMaterialArtifactBytes(e,t){let n=this.#F(e,t);return n.ok?f(n.value===void 0):n}#F(e,t){Co(t);let n=this.#h.get(e),r=n===void 0?void 0:n.kind===`bytes`?n.owner.digest:n.kind===`ready`?n.digest:void 0,i=`bytes`in t?t.bytes:void 0,a=r===void 0&&i!==void 0?ai(i,t.digest):void 0;if(n===void 0)return`prepare`in t?f({digest:t.digest,prepare:t.prepare,...t.recipe===void 0?{}:{recipe:t.recipe}}):f(a);let o=r===void 0?i===void 0||wo(n,a,i)?`bytes`:To(this.#v,e,n,t):r===t.digest?To(this.#v,e,n,t):`bytes`;return o===void 0?f(void 0):g({code:`material-artifact-conflict`,expected:`one immutable source, interface, and ABI receipt per program key`,hint:`re-cook the conflicting program`,detail:{key:e,dimension:o,...r===void 0?{}:{existingDigest:r},incomingDigest:t.digest}})}installMaterialArtifactBytes(e,t){let n=this.#F(e,t).unwrap();if(n!==void 0){if(t.bytes.length===0)throw Error(`ShaderRegistry: empty material program`);this.#I(e,t,n)}}validateMaterialArtifactSource(e,t){let n=this.#F(e,t);return n.ok?f(n.value===void 0):n}installMaterialArtifactSource(e,t){let n=this.#F(e,t).unwrap();n!==void 0&&this.#I(e,t,n)}#I(e,t,n){let r=this.#v.admit({ownerId:e,revision:1,schema:t.paramSchema}),i=t.receipt===void 0?void 0:Ja(t.receipt),a=t.entryPoints===void 0?void 0:structuredClone(t.entryPoints);Do(a),this.#h.set(e,{kind:`bytes`,owner:n,...t.forwardFog===void 0?{}:{forwardFog:t.forwardFog},...t.variantReferences===void 0?{}:{variantReferences:ja(t.variantReferences)},paramSchemaProjection:r,...i===void 0?{}:{receipt:i},...a===void 0?{}:{entryPoints:a}})}prepareMaterialArtifact(e,t){let n=this.#h.get(e);if(n?.kind!==`bytes`)return f(!0);let r=n.owner,i=r.prepare;if(i===void 0||r.bytes!==void 0)return f(!0);if(r.failure!==void 0)return g(r.failure);r.pending??=(async()=>i())().then(t=>{if(!t.ok)return r.failure=t.error,t;let n=new Uint8Array(t.value);return n.byteLength===0||`sha256:${_(h(n))}`!==r.digest?(r.failure=new k({code:`shader-compile-failed`,expected:`rebuilt bytes matching the published material digest`,hint:`recook the Pack and pair it with its Engine shader library`,message:`Rebuilt material '${e}' does not match its artifact`}),g(r.failure)):(r.bytes=n,f(void 0))}).catch(t=>g(new k({code:`shader-compile-failed`,expected:`the selected material task completes`,hint:`retry material preparation with the current task executor`,message:`Unable to prepare material '${e}': ${String(t)}`,detail:{code:`shader-compile-failed`,compilerMessages:[],reason:String(t)}}))).finally(()=>{delete r.pending});let a=r.pending;return this.#s.has(a)||(this.#s.add(a),a.then(()=>this.#s.delete(a))),t?.(a),f(!1)}pendingMaterialPreparations(){return this.#s.size===0?void 0:Promise.all(this.#s).then(e=>e.find(e=>!e.ok)??f(void 0))}installMaterialTemplateVariants(e,t){let n=this.#h.get(e);if(n===void 0||n.kind===`template`)throw Error(`ShaderRegistry: missing material base program '${e}'`);if(n.templateVariants!==void 0)return;let r=Pa(e,this.#R(e).paramSchema,t.map(({defines:e,select:t})=>({defines:e,resolve:()=>this.#R(t())})));this.#h.set(e,{...n,templateVariants:r})}#L(e,t){if(t.kind===`ready`)return t.publication;if(t.kind===`template`){let n=this.resolveProgramTemplate(t.program,t.selection);if(!n.ok)return n;let r=n.value,i=this.#M(e,{source:r.program.source,sourceReference:r.program.sourceReference,paramSchema:t.paramSchemaProjection.schema,...r.receipt===void 0?{}:{receipt:r.receipt},...r.forwardFog===void 0?{}:{forwardFog:r.forwardFog},...r.program.entryPoints===void 0?{}:{entryPoints:r.program.entryPoints}},void 0,r.program);return this.#h.set(e,{kind:`ready`,publication:i}),i}let n=t.owner;if(n.prepare!==void 0&&n.bytes===void 0)return g(n.failure??j({hash:e,hint:`prepare the selected material program before reading its WGSL`}));let r=oi(n),i=this.#M(e,{source:r.read(),sourceReference:r,...t.variantReferences===void 0?{}:{variantReferences:t.variantReferences},paramSchema:t.paramSchemaProjection.schema,...t.receipt===void 0?{}:{receipt:t.receipt},...t.forwardFog===void 0?{}:{forwardFog:t.forwardFog},...t.entryPoints===void 0?{}:{entryPoints:t.entryPoints}},void 0,t.owner.program);return t.owner.program=i.value.program,t.owner.source=i.value.program.sourceReference,this.#h.set(e,{kind:`ready`,publication:i,digest:t.owner.digest,...n.prepare===void 0?{}:{sourceBacked:!0},...n.recipe===void 0?{}:{recipe:n.recipe},...t.templateVariants===void 0?{}:{templateVariants:t.templateVariants}}),i}findMaterialArtifact(e,t){let n=this.#h.get(e);if(t!==`optional`||n!==void 0&&(n.kind!==`bytes`||n.owner.prepare===void 0||n.owner.bytes!==void 0))return n===void 0?g($n({identifier:e,expected:Array.from(this.#h.keys()),hint:`register the shader via ShaderRegistry.installMaterialArtifact('${e}', ...) at engine boot, or grep '${Za}' to enumerate engine-shipped reserved identifiers`})):this.#L(e,n)}materialArtifact(e){let t=this.#h.get(e);if(!(t===void 0||t.kind===`bytes`&&t.owner.prepare!==void 0&&t.owner.bytes===void 0))return this.#L(e,t).unwrap()}materialParamSchemaProjection(e){let t=this.#h.get(e);return t?.kind===`ready`?t.publication.value.paramSchemaProjection:t?.paramSchemaProjection}materialArtifactSourceRecipe(e){let t=this.#h.get(e);return t?.kind===`bytes`?t.owner.recipe:t?.kind===`ready`?t.recipe:void 0}isSourceBackedMaterialArtifact(e){let t=this.#h.get(e);return t?.kind===`bytes`?t.owner.prepare!==void 0:t?.kind===`ready`&&t.sourceBacked===!0}materialVariantArtifactIdentifier(e,t){if(t===void 0||!this.isSourceBackedMaterialArtifact(e))return e;let n=this.#h.get(e),r=n?.kind===`bytes`?n.variantReferences:n?.kind===`ready`?n.publication.value.variantReferences:void 0;if(r===void 0)return e;let i=this.materialShaderManifestEntry(e),a=i===void 0?void 0:Ca(i,t);return a===void 0?e:Ia(a)??r.find(({defines:e})=>e===a.defines)?.identifier??e}hasPendingMaterialPreparations(){return this.#s.size>0}isMaterialArtifactPreparationPending(e){let t=this.#h.get(e);return t?.kind===`bytes`&&t.owner.pending!==void 0}materialArtifactDeclaration(e){let t=this.#h.get(e);if(t!==void 0)return t.kind===`ready`?{kind:`ready`,entry:t.publication.value}:t.kind===`template`?{kind:`template`,paramSchema:t.paramSchemaProjection.schema}:{kind:t.owner.prepare===void 0?`bytes`:`source`,...t.variantReferences===void 0?{}:{variantReferences:t.variantReferences},paramSchema:t.paramSchemaProjection.schema,...t.receipt===void 0?{}:{receipt:t.receipt},...t.forwardFog===void 0?{}:{forwardFog:t.forwardFog},...t.entryPoints===void 0?{}:{entryPoints:structuredClone(t.entryPoints)}}}materialShaderIdentifiers(){return this.#h.keys()}paramSchemaProjectionStats(){return this.#v.stats()}*materialShaderManifestEntries(){yield*(this.#y?.materials??ro).values(),yield*this.#b.values()}materialShaderManifestEntry(e){let t=this.#y?.materials.get(e)??this.#b.get(e);if(t!==void 0)return t;let n=this.#h.get(e);if(n?.kind!==`template`&&n?.templateVariants!==void 0)return n.templateVariants;let r=n?.kind===`bytes`?n.variantReferences:n?.kind===`ready`?n.publication.value.variantReferences:void 0;if(r===void 0)return;let i=La(e,r,e=>this.#R(e));return this.#b.set(e,i),i}#R(e){let t=this.#h.get(e);if(t===void 0||t.kind===`template`)throw Error(`ShaderRegistry: missing material variant program '${e}'`);if(t.kind===`ready`){let e=t.publication.value;return{read:()=>e.program.sourceReference,paramSchema:e.paramSchema,...e.receipt===void 0?{}:{receipt:e.receipt},...e.forwardFog===void 0?{}:{forwardFog:e.forwardFog},...e.program.entryPoints===void 0?{}:{entryPoints:e.program.entryPoints}}}let n=t.owner;return{read:()=>oi(n),...n.prepare===void 0?{}:{prepared:()=>n.bytes!==void 0},paramSchema:t.paramSchemaProjection.schema,...t.receipt===void 0?{}:{receipt:t.receipt},...t.forwardFog===void 0?{}:{forwardFog:t.forwardFog},...t.entryPoints===void 0?{}:{entryPoints:t.entryPoints}}}},no=new Map,ro=new Map;function io(e){if(typeof e!=`object`||!e||!(`entries`in e))return g(A({message:"ShaderRegistry: manifest missing required `entries` field",hint:"manifest schema requires top-level `entries: ManifestEntry[]`"}));let t=e.entries;if(!Array.isArray(t))return g(A({message:`ShaderRegistry: manifest.entries is not an array`,hint:"manifest schema requires `entries: ManifestEntry[]`"}));let n=new Map;for(let e of t){if(!oo(e))return g(A({message:`ShaderRegistry: manifest entry missing required fields`,hint:`every entry needs {hash, wgsl, glsl, bindings} per @forgeax/engine-types.ManifestEntry`,reason:`bad entry: ${JSON.stringify(e)}`}));n.set(e.hash,e)}let{materialShaders:r}=e,i=new Map;if(Array.isArray(r))for(let e of r){if(!so(e))return g(A({message:`ShaderRegistry: manifest material shader entry missing required fields`,hint:`every material shader entry needs {identifier, sourcePath, composedWgsl, paramSchema, variants}`,reason:`bad material shader entry: ${JSON.stringify(e)}`}));if(i.has(e.identifier))return g(A({message:`ShaderRegistry: manifest contains duplicate material shader identifiers`,hint:`materialShaders[] must contain one row per identifier`,reason:`duplicate material shader identifier: ${e.identifier}`}));let t=Ha(e);if(t!==void 0)return g(t);U(e)||Oa(e),i.set(e.identifier,e)}return f({entries:n,materials:i,publicationEntryCount:t.length})}function ao(e,t){let n=Object.getOwnPropertyDescriptor(e,t);return typeof n?.value==`string`||typeof n?.get==`function`&&n.set===void 0}function oo(e){if(typeof e!=`object`||!e)return!1;if(U(e))return!0;let t=e;return typeof t.hash!=`string`||!ao(t,`wgsl`)?!1:typeof t.bindings==`string`&&lo(t)&&fo(t)}function so(e){if(typeof e!=`object`||!e)return!1;if(U(e))return!0;let t=e;return!bo(t)||!go(t.hash)||!fo(t)||!Array.isArray(t.variants)?!1:t.variants.every(co)&&xo(t)}function co(e){if(typeof e!=`object`||!e)return!1;let t=e;return typeof t.definesKey==`string`&&ao(t,`composedWgsl`)&&go(t.hash)&&fo(t)&&uo(t.defines)&&(t.receipt===void 0||n(t.receipt))}function lo(t){return t.role!==void 0&&!r(t.role)||t.glsl!==void 0&&t.glsl!==null&&typeof t.glsl!=`string`||t.identifier!==void 0&&(typeof t.identifier!=`string`||t.identifier.length===0)?!1:(t.defines===void 0||uo(t.defines))&&(t.programContract===void 0||e(t.programContract))}function uo(e){return typeof e!=`object`||!e||Array.isArray(e)?!1:Object.values(e).every(e=>typeof e==`boolean`)}function fo(e){return po(e.entryPoints)&&mo(e)}function po(e){return e===void 0||oe(e)}function mo(e){return ho(e.hash)&&_o(e.sourceDigest)&&vo(e.compilerProfile)&&(Ne(e)||yo(e.reflection))}function ho(e){return e===void 0||typeof e==`string`}function go(e){return e===void 0||typeof e==`string`&&e.length>0}function _o(e){return e===void 0||/^[a-f0-9]{64}$/.test(String(e))}function vo(e){return e===void 0||c(e)}function yo(e){return e===void 0||u(e)}function bo(e){return typeof e.identifier==`string`&&typeof e.sourcePath==`string`&&ao(e,`composedWgsl`)&&typeof e.paramSchema==`string`}function xo(e){return(e.receipt===void 0||n(e.receipt))&&(e.uvSetCount===void 0||typeof e.uvSetCount==`number`)}function So(e){let t=Object.entries(e).sort(([e],[t])=>e<t?-1:+(e>t));return t.every(([,e])=>e)?``:t.map(([e,t])=>`${e}=${t}`).join(`+`)}function Co(e){if(e.forwardFog!==void 0&&e.forwardFog!==`height-vertex/1`)throw Error(`ShaderRegistry: invalid Forward fog contract`);if(ja(e.variantReferences),e.receipt!==void 0&&!n(e.receipt))throw Error(`ShaderRegistry: invalid material ABI receipt`);if(e.entryPoints!==void 0&&!oe(e.entryPoints))throw Error(`ShaderRegistry: invalid shader entry read contract`);if(e.entryPoints!==void 0&&e.receipt?.entryPoints!==void 0&&!ni(e.entryPoints,e.receipt.entryPoints))throw Error(`ShaderRegistry: conflicting shader entry read contract for immutable source`)}function wo(e,t,n){if(e.kind!==`ready`)return!0;let r=e.publication.value;return t?.source!==void 0&&r.program.sourceReference===t.source?!1:!br(new TextEncoder().encode(r.source),n)}function To(e,t,n,r){let i=n.kind===`ready`?n.publication.value:void 0,a=i?.paramSchema??(n.kind===`ready`?e.get(t,1)?.schema:n.paramSchemaProjection.schema);if(a!==void 0&&JSON.stringify(a)!==JSON.stringify(r.paramSchema))return`param-schema`;let o=i?.variantReferences??(n.kind===`bytes`?n.variantReferences:void 0);if(JSON.stringify(o)!==JSON.stringify(ja(r.variantReferences)))return`receipt`;let s=i?.receipt??(n.kind===`bytes`?n.receipt:void 0);if(!ni(Eo(n),r.entryPoints??r.receipt?.entryPoints)||JSON.stringify(s)!==JSON.stringify(r.receipt))return`receipt`}function Eo(e){return e.kind===`ready`?e.publication.value.program.entryPoints:e.kind===`bytes`?e.entryPoints??e.receipt?.entryPoints:void 0}function Do(e){if(typeof e==`object`&&e&&!Object.isFrozen(e)){for(let t of Object.values(e))Do(t);Object.freeze(e)}}var Oo=`struct AutoExposureParameters {
  compensationEv: f32,
  rangeMinEv: f32,
  rangeMaxEv: f32,
  upRate: f32,
  downRate: f32,
  deltaTime: f32,
  fallback: f32,
  generation: f32,
                                                                  
  adaptation: vec4<f32>,
};

fn finite(value: f32) -> bool {
                                                                   
  return value == value && abs(value) <= 3.402823e+37;
}

fn legacyExposureSampleWeight(
  block: vec2<u32>,
  center: vec2<f32>,
  inverseExtentSquared: vec2<f32>,
) -> u32 {
  let delta = vec2<f32>(block) - center;
  let distanceSquared =
    delta.x * delta.x * inverseExtentSquared.x +
    delta.y * delta.y * inverseExtentSquared.y;
  if (distanceSquared <= 0.25) { return 3u; }
  if (distanceSquared <= 0.75) { return 2u; }
  return 1u;
}

                                                                         
fn classifyExposureSample(sample: vec3<f32>) -> vec2<u32> {
  if (!finite(sample.r) || !finite(sample.g) || !finite(sample.b)) { return vec2<u32>(0u); }
  let luminance = dot(sample, vec3<f32>(0.2126, 0.7152, 0.0722));
  if (!finite(luminance) || luminance <= 0.0) { return vec2<u32>(0u); }
  let bin = min(u32(clamp(log2(luminance) + 12.0, 0.0, 23.999) * (256.0 / 24.0)), 255u);
  return vec2<u32>(bin, 1u);
}
const UE_HISTOGRAM_SIZE = 64u;
const UE_HISTOGRAM_MIN_LOG = -10.0;
const UE_HISTOGRAM_MAX_LOG = 20.0;
const UE_SAMPLE_BIT = 0x80000000u;

fn exposureSampleScale(grid: vec2<u32>) -> u32 {
                                                                         
                                                                              
                                                                                
  return min(524288u, 0xffffffffu / 4u / max(grid.x, 1u) / max(grid.y, 1u));
}

fn classifyUeExposureQuad(source: texture_2d<f32>, origin: vec2<u32>, scale: u32) -> u32 {
  let pixel = vec2<i32>(origin);
  let filtered = (
    textureLoad(source, pixel, 0).rgb +
    textureLoad(source, pixel + vec2<i32>(1, 0), 0).rgb +
    textureLoad(source, pixel + vec2<i32>(0, 1), 0).rgb +
    textureLoad(source, pixel + vec2<i32>(1, 1), 0).rgb
  ) * 0.25;
  return classifyUeExposureColor(filtered, scale);
}

fn classifyUeExposureColor(color: vec3<f32>, scale: u32) -> u32 {
  let luminance = dot(color, vec3<f32>(1.0 / 3.0));
  if (!finite(luminance) || luminance <= exp2(UE_HISTOGRAM_MIN_LOG)) { return 0u; }
  let range = UE_HISTOGRAM_MAX_LOG - UE_HISTOGRAM_MIN_LOG;
  let position = clamp((log2(luminance) - UE_HISTOGRAM_MIN_LOG) / range, 0.0, 1.0) * f32(UE_HISTOGRAM_SIZE - 1u);
  let low = u32(position);
  let highWeight = u32(fract(position) * f32(scale));
  return UE_SAMPLE_BIT | (highWeight << 8u) | low;
}

fn classifyExposureBlock(
  source: texture_2d<f32>,
  parameters: AutoExposureParameters,
  block: vec2<u32>,
  dimensions: vec2<u32>,
  scale: u32,
  halfResolution: bool,
) -> vec4<u32> {
  if (halfResolution) {
    if (any(block >= dimensions / vec2<u32>(2u))) { return vec4<u32>(0u); }
    let p = vec2<i32>(block * 2u);
    return vec4<u32>(
      classifyUeExposureColor(textureLoad(source, p, 0).rgb, scale),
      classifyUeExposureColor(textureLoad(source, p + vec2<i32>(1, 0), 0).rgb, scale),
      classifyUeExposureColor(textureLoad(source, p + vec2<i32>(0, 1), 0).rgb, scale),
      classifyUeExposureColor(textureLoad(source, p + 1, 0).rgb, scale),
    );
  }
  if (parameters.adaptation.x == 1.0) {
                                                                                   
    if (any(block >= dimensions / vec2<u32>(4u))) { return vec4<u32>(0u); }
    let origin = block * 4u;
    return vec4<u32>(
      classifyUeExposureQuad(source, origin, scale),
      classifyUeExposureQuad(source, origin + vec2<u32>(2u, 0u), scale),
      classifyUeExposureQuad(source, origin + vec2<u32>(0u, 2u), scale),
      classifyUeExposureQuad(source, origin + vec2<u32>(2u, 2u), scale),
    );
  }
  let pixel = min(block * 4u + vec2<u32>(2u), dimensions - vec2<u32>(1u));
  let value = classifyExposureSample(textureLoad(source, vec2<i32>(pixel), 0).rgb);
  let grid = (dimensions + vec2<u32>(3u)) / vec2<u32>(4u);
  let center = (vec2<f32>(grid) - vec2<f32>(1.0)) * 0.5;
  let extent = 1.0 / max(center, vec2<f32>(1.0));
  let weight = value.y * legacyExposureSampleWeight(block, center, extent * extent);
  return vec4<u32>((weight << 8u) | value.x, 0u, 0u, 0u);
}

                                                                           
                                                                
fn exposureBinWeights(record: u32, scale: u32) -> vec3<u32> {
  let bin = record & 255u;
  let weight = (record & ~UE_SAMPLE_BIT) >> 8u;
  if ((record & UE_SAMPLE_BIT) == 0u) { return vec3<u32>(bin, weight, 0u); }
  return vec3<u32>(bin, select(scale - weight, 0u, bin == 0u), weight);
}

                                                                                
fn ueAdaptExposure(current: f32, targetGain: f32, parameters: AutoExposureParameters) -> f32 {
  let currentEv = -log2(current);
  let targetEv = -log2(targetGain);
  let difference = targetEv - currentEv;
  let distance = abs(difference);
  let rate = select(parameters.downRate, parameters.upRate, difference > 0.0);
  let dt = parameters.deltaTime;
  if (rate <= 0.0 || dt <= 0.0 || distance == 0.0) { return current; }
  let transition = 1.5;
  if (distance > transition) {
    let step = min(distance, dt * rate);
    return exp2(-(currentEv + sign(difference) * step));
  }
                                                               
  let referenceStep = 1.0 / 60.0;
  let referenceFraction = 1.0 - exp2(-referenceStep * rate);
  let frameFraction = 1.0 - exp2(-dt * rate);
  let fractionRatio = select(dt / referenceStep, frameFraction / referenceFraction, referenceFraction > 0.0);
  let blend = min(1.0, fractionRatio * (referenceStep * rate / transition));
  return exp2(-mix(currentEv, targetEv, blend));
}

fn adaptExposureHistogram(counts: array<u32, 256>, sampleTotal: u32, previous: vec4<f32>, parameters: AutoExposureParameters) -> vec4<f32> {
    let validParameters =
      finite(parameters.compensationEv) &&
      finite(parameters.rangeMinEv) &&
      finite(parameters.rangeMaxEv) &&
      parameters.rangeMinEv <= parameters.rangeMaxEv &&
      finite(parameters.upRate) &&
      finite(parameters.downRate) &&
      finite(parameters.deltaTime) &&
      parameters.deltaTime >= 0.0 &&
      finite(parameters.fallback) &&
      parameters.fallback > 0.0 &&
      finite(parameters.generation);
    let safeFallback = select(
      1.0,
      parameters.fallback,
      finite(parameters.fallback) && parameters.fallback > 0.0,
    );
    let safeGeneration = select(0.0, parameters.generation, finite(parameters.generation));
    let ue = parameters.adaptation.x == 1.0;
    let total = f32(sampleTotal);
    let legacyLowRank = min(sampleTotal, u32(total * 0.05));
    let legacyHighRank = min(sampleTotal, max(legacyLowRank + 1u, u32(ceil(total * 0.95))));
    let lowRank = select(f32(legacyLowRank), total * 0.10, ue);
    let highRank = select(f32(legacyHighRank), total * 0.90, ue);
    var cumulative = 0u;
    var clippedWeightedLog = 0.0;
    var clippedTotal = 0.0;
    let bins = select(256u, UE_HISTOGRAM_SIZE, ue);
    for (var index = 0u; index < bins; index += 1u) {
      let count = counts[index];
      let begin = cumulative;
      cumulative += count;
      let keptBegin = max(f32(begin), lowRank);
      let keptEnd = min(f32(cumulative), highRank);
      if (keptEnd > keptBegin) {
        let kept = keptEnd - keptBegin;
        clippedTotal += kept;
        let legacyLog = -12.0 + (f32(index) + 0.5) * (24.0 / 256.0);
        let ueLog = mix(UE_HISTOGRAM_MIN_LOG, UE_HISTOGRAM_MAX_LOG, f32(index) / f32(UE_HISTOGRAM_SIZE - 1u));
        clippedWeightedLog += kept * select(legacyLog, ueLog, ue);
      }
    }
    let averageLog = select(0.0, clippedWeightedLog / clippedTotal, clippedTotal > 0.0);
    let measuredExposure = exp2(-averageLog) * 0.18;
    let gainEv = log2(max(measuredExposure, 1e-6));
    let legacyTarget = exp2(clamp(gainEv + parameters.compensationEv, parameters.rangeMinEv, parameters.rangeMaxEv));
    let ueGainEv = clamp(log2(0.18) - averageLog, parameters.rangeMinEv, parameters.rangeMaxEv);
    let ueTarget = min(10000.0, exp2(ueGainEv)) * exp2(parameters.compensationEv);
    let targetExposure = select(
      safeFallback,
      select(legacyTarget, ueTarget, ue),
      validParameters && clippedTotal > 0.0 && finite(measuredExposure),
    );
    let hasPrevious = validParameters && previous.y > 0.5 && previous.z == safeGeneration && previous.w == safeFallback && finite(previous.x) && previous.x > 0.0;
    let current = select(safeFallback, previous.x, hasPrevious);
    if (ue) {
      let hasTarget = validParameters && clippedTotal > 0.0 && finite(targetExposure) && targetExposure > 0.0;
      if (!hasTarget) {
        return vec4<f32>(current, select(0.0, 1.0, hasPrevious), safeGeneration, safeFallback);
      }
      if (!hasPrevious) {
        return vec4<f32>(targetExposure, 1.0, safeGeneration, safeFallback);
      }
      let adapted = ueAdaptExposure(current, targetExposure, parameters);
      let exposure = select(current, adapted, finite(adapted) && adapted > 0.0);
      return vec4<f32>(exposure, 1.0, safeGeneration, safeFallback);
    }
    let rate = select(parameters.downRate, parameters.upRate, targetExposure > current);
    let safeRate = select(0.0, rate, finite(rate) && rate >= 0.0);
    let dt = select(0.0, parameters.deltaTime, finite(parameters.deltaTime) && parameters.deltaTime >= 0.0);
    let amount = 1.0 - exp(-safeRate * dt);
    let adapted = select(current, current + (targetExposure - current) * amount, validParameters && finite(targetExposure) && finite(current) && dt > 0.0 && safeRate > 0.0);
    let exposure = select(safeFallback, adapted, finite(adapted) && adapted > 0.0);
    return vec4<f32>(exposure, 1.0, safeGeneration, safeFallback);
}
`,ko=`                                                                                             
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var classified: texture_2d<u32>;
@group(0) @binding(2) var histogram: texture_2d<u32>;
@group(0) @binding(3) var<uniform> previous: vec4<f32>;
@group(0) @binding(4) var<uniform> parameters: AutoExposureParameters;

@vertex fn auto_exposure_fullscreen(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let positions = array<vec2<f32>, 3>(vec2<f32>(-1., -1.), vec2<f32>(3., -1.), vec2<f32>(-1., 3.));
  return vec4<f32>(positions[index], 0., 1.);
}

@fragment fn auto_exposure_classify(@builtin(position) position: vec4<f32>) -> @location(0) vec4<u32> {
  let dimensions = textureDimensions(source, 0);
  let sampleGrid = (dimensions + vec2<u32>(3u)) / vec2<u32>(4u);
  let block = vec2<u32>(position.xy);
  return classifyExposureBlock(source, parameters, block, dimensions, exposureSampleScale(sampleGrid), false);
}

@fragment fn auto_exposure_classify_half(@builtin(position) position: vec4<f32>) -> @location(0) vec4<u32> {
  let dimensions = textureDimensions(source, 0);
  let sampleGrid = (dimensions + vec2<u32>(1u)) / vec2<u32>(2u);
  return classifyExposureBlock(source, parameters, vec2<u32>(position.xy), dimensions, exposureSampleScale(sampleGrid), true);
}

@fragment fn auto_exposure_tile_histogram(@builtin(position) position: vec4<f32>) -> @location(0) vec4<u32> {
  let grid = textureDimensions(classified, 0);
  let tileColumns = (grid.x + 15u) / 16u;
  let tileIndex = u32(position.y);
  let origin = vec2<u32>(tileIndex % tileColumns, tileIndex / tileColumns) * vec2<u32>(16u);
  let firstBin = u32(position.x) * 4u;
  let scale = exposureSampleScale(grid);
  var counts = vec4<u32>(0u);
  for (var y = 0u; y < 16u; y++) {
    for (var x = 0u; x < 16u; x++) {
      let samplePixel = origin + vec2<u32>(x, y);
      if (any(samplePixel >= grid)) { continue; }
      let records = textureLoad(classified, vec2<i32>(samplePixel), 0);
      for (var lane = 0u; lane < 4u; lane++) {
        let value = exposureBinWeights(records[lane], scale);
        if (value.x >= firstBin && value.x < firstBin + 4u) {
          counts[value.x - firstBin] += value.y;
        }
        let next = value.x + 1u;
        if (next >= firstBin && next < firstBin + 4u) {
          counts[next - firstBin] += value.z;
        }
      }
    }
  }
  return counts;
}

@fragment fn auto_exposure_reduce_histogram(@builtin(position) position: vec4<f32>) -> @location(0) vec4<u32> {
  let size = textureDimensions(histogram, 0);
  let first = u32(position.y) * 16u;
  var counts = vec4<u32>(0u);
  for (var row = first; row < min(first + 16u, size.y); row++) {
    counts += textureLoad(histogram, vec2<i32>(i32(position.x), i32(row)), 0);
  }
  return counts;
}

@fragment fn auto_exposure_adapt_fragment() -> @location(0) vec4<f32> {
  var counts: array<u32, 256>;
  var total = 0u;
  for (var quartet = 0u; quartet < 64u; quartet++) {
    let value = textureLoad(histogram, vec2<i32>(i32(quartet), 0), 0);
    for (var lane = 0u; lane < 4u; lane++) {
      counts[quartet * 4u + lane] = value[lane];
      total += value[lane];
    }
  }
  return adaptExposureHistogram(counts, total, previous, parameters);
}
`,Ao=`${Oo}
                                                                            
                                                                          
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> histogram: array<atomic<u32>>;
@group(0) @binding(2) var<storage, read_write> state: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> candidate: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> parameters: AutoExposureParameters;

var<workgroup> localHistogram: array<atomic<u32>, 256>;
var<workgroup> totals: array<u32, 64>;
var<workgroup> sampleTotal: u32;

fn accumulateSample(
  block: vec2<u32>,
  dimensions: vec2<u32>,
  scale: u32,
  halfResolution: bool,
) {
  let classified = classifyExposureBlock(source, parameters, block, dimensions, scale, halfResolution);
  for (var lane = 0u; lane < 4u; lane++) {
    let value = exposureBinWeights(classified[lane], scale);
    if (value.y > 0u) { atomicAdd(&localHistogram[value.x], value.y); }
    if (value.z > 0u) { atomicAdd(&localHistogram[value.x + 1u], value.z); }
  }
}

@compute @workgroup_size(256, 1, 1)
fn auto_exposure_clear(@builtin(local_invocation_index) localIndex: u32) {
  atomicStore(&histogram[localIndex], 0u);
}

@compute @workgroup_size(256, 1, 1)
fn auto_exposure_histogram(
  @builtin(local_invocation_index) localIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(num_workgroups) numWorkgroups: vec3<u32>,
) {
  meterHistogram(localIndex, workgroupId, numWorkgroups, false);
}

@compute @workgroup_size(256, 1, 1)
fn auto_exposure_histogram_half(
  @builtin(local_invocation_index) localIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>,
  @builtin(num_workgroups) numWorkgroups: vec3<u32>,
) {
  meterHistogram(localIndex, workgroupId, numWorkgroups, true);
}

fn meterHistogram(localIndex: u32, workgroupId: vec3<u32>, numWorkgroups: vec3<u32>, halfResolution: bool) {
  let dimensions = textureDimensions(source);
  let stride = select(4u, 2u, halfResolution);
  let sampleGrid = (dimensions.xy + vec2<u32>(stride - 1u)) / vec2<u32>(stride);
  let scale = exposureSampleScale(sampleGrid);

                                                                           
                                                                             
  atomicStore(&localHistogram[localIndex], 0u);
  workgroupBarrier();
  let localGrid = vec2<u32>(localIndex % 16u, localIndex / 16u);
  let tileSize = vec2<u32>(16u);
  let blockStart = workgroupId.xy * tileSize + localGrid;
  let blockStride = numWorkgroups.xy * tileSize;
  for (var blockY = blockStart.y; blockY < sampleGrid.y; blockY += blockStride.y) {
    for (var blockX = blockStart.x; blockX < sampleGrid.x; blockX += blockStride.x) {
      accumulateSample(
        vec2<u32>(blockX, blockY),
        dimensions,
        scale,
        halfResolution,
      );
    }
  }
  workgroupBarrier();

                                                                           
                                                                              
  let localCount = atomicLoad(&localHistogram[localIndex]);
  if (localCount > 0u) {
    atomicAdd(&histogram[localIndex], localCount);
  }
}

@compute @workgroup_size(64, 1, 1)
fn auto_exposure_adapt(@builtin(local_invocation_index) localIndex: u32) {
  var total = 0u;
  for (var index = localIndex; index < 256u; index += 64u) {
    total += atomicLoad(&histogram[index]);
  }
  totals[localIndex] = total;
  workgroupBarrier();
  if (localIndex == 0u) {
    var reducedTotal = 0u;
    for (var lane = 0u; lane < 64u; lane += 1u) {
      reducedTotal += totals[lane];
    }
    sampleTotal = reducedTotal;
  }
  workgroupBarrier();
  if (localIndex == 0u) {
    var counts: array<u32, 256>;
    for (var index = 0u; index < 256u; index++) { counts[index] = atomicLoad(&histogram[index]); }
    candidate[0] = adaptExposureHistogram(counts, sampleTotal, state[0], parameters);
  }
}
`,jo=`${Oo}
${ko}`,Mo=`forgeax::engine-light-texture-resample-compute`,No=`forgeax::engine-light-texture-resample-fragment`,Po=`
struct FullscreenOutput {
  @builtin(position) position : vec4<f32>,
}

@group(1) @binding(0) var sourceColor : texture_2d<f32>;
@group(1) @binding(1) var sourceSampler : sampler;
@group(1) @binding(3) var sourceDepth : texture_depth_2d;
@group(1) @binding(4) var sourceDepthSampler : sampler;

@vertex
fn vs_main(@builtin(vertex_index) vertexIndex : u32) -> FullscreenOutput {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(3.0, -1.0),
    vec2<f32>(-1.0, 3.0),
  );
  var output : FullscreenOutput;
  output.position = vec4<f32>(positions[vertexIndex], 0.0, 1.0);
  return output;
}

@fragment
fn fs_main(input : FullscreenOutput) -> @location(0) f32 {
  let dimensions = textureDimensions(sourceDepth);
  let pixel = vec2<i32>(
    clamp(input.position.xy, vec2<f32>(0.0), vec2<f32>(dimensions) - vec2<f32>(1.0)),
  );
  return textureLoad(sourceDepth, pixel, 0);
}
`,Fo=`
struct FullscreenOutput {
  @builtin(position) position : vec4<f32>,
}

@group(1) @binding(0) var sourceColor : texture_multisampled_2d<f32>;
@group(1) @binding(1) var sourceSampler : sampler;
@group(1) @binding(3) var sourceDepth : texture_depth_multisampled_2d;
@group(1) @binding(4) var sourceDepthSampler : sampler;

@vertex
fn vs_main(@builtin(vertex_index) vertexIndex : u32) -> FullscreenOutput {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(3.0, -1.0),
    vec2<f32>(-1.0, 3.0),
  );
  var output : FullscreenOutput;
  output.position = vec4<f32>(positions[vertexIndex], 0.0, 1.0);
  return output;
}

`,Io=`
struct NearestSample {
  index: i32,
  depth: f32,
}

fn nearestSample(pixel: vec2<i32>) -> NearestSample {
  var result = NearestSample(0, textureLoad(sourceDepth, pixel, 0));
  for (var sample = 1; sample < 4; sample += 1) {
    let depth = textureLoad(sourceDepth, pixel, sample);
    if (depth > result.depth) {
      result = NearestSample(sample, depth);
    }
  }
  return result;
}

fn resolvePixel(input: FullscreenOutput) -> vec2<i32> {
  let dimensions = textureDimensions(sourceDepth);
  return vec2<i32>(
    clamp(input.position.xy, vec2<f32>(0.0), vec2<f32>(dimensions) - vec2<f32>(1.0)),
  );
}
`,Lo=`
${Fo}
${Io}
struct PairedOutput {
  @location(0) color: vec4<f32>,
  @location(1) depth: f32,
}
@fragment
fn fs_main(input: FullscreenOutput) -> PairedOutput {
  let pixel = resolvePixel(input);
  let selected = nearestSample(pixel);
  return PairedOutput(textureLoad(sourceColor, pixel, selected.index), selected.depth);
}
`,Ro=`
${Fo}
${Io}
@fragment
fn fs_main(input: FullscreenOutput) -> @location(0) vec4<f32> {
  let pixel = resolvePixel(input);
  return textureLoad(sourceColor, pixel, nearestSample(pixel).index);
}
`,zo=`
${Fo}
${Io}
@fragment
fn fs_main(input: FullscreenOutput) -> @location(0) f32 {
  return nearestSample(resolvePixel(input)).depth;
}
`,Bo=`                                                                      
                                                                     
const SKY_SH_PACKED_VECTORS: u32 = 7u;
const SKY_SH_TILES_PER_AXIS: u32 = 16u;
const SKY_SH_TILE_COUNT: u32 = 1536u;
const SKY_SH_REDUCE_WIDTH: u32 = 32u;

struct SkyShProjectionParams {
  cameraCube: u32,
  _padding0: u32,
  _padding1: u32,
  _padding2: u32,
}

@group(0) @binding(0) var skyShSource: texture_cube<f32>;
@group(0) @binding(1) var skyShSampler: sampler;
@group(0) @binding(2) var<uniform> skyShParams: SkyShProjectionParams;
@group(0) @binding(3) var skyShPartials: texture_2d<f32>;

                                                                              
const SKY_SH_INV_PI: f32 = 0.3183098861837907;
const SKY_SH_L0: f32 = SKY_SH_INV_PI / 4.0;
const SKY_SH_L1: f32 = SKY_SH_INV_PI / 2.0;
const SKY_SH_CROSS: f32 = 15.0 * SKY_SH_INV_PI / 16.0;
const SKY_SH_Z2: f32 = 5.0 * SKY_SH_INV_PI / 64.0;
const SKY_SH_X2_MINUS_Y2: f32 = 15.0 * SKY_SH_INV_PI / 64.0;

fn skyShPackedSample(slot: u32, n: vec3f, rgb: vec3f, weight: f32) -> vec4f {
  if (slot == 6u) {
    let axisDifference = n.x * n.x - n.y * n.y;
    return vec4f(rgb * (SKY_SH_X2_MINUS_Y2 * axisDifference * weight), weight);
  }

                                                                          
  let zTerm = SKY_SH_Z2 * (3.0 * n.z * n.z - 1.0);
  if (slot < 3u) {
    return vec4f(SKY_SH_L1 * n, SKY_SH_L0 - zTerm) * (rgb[slot] * weight);
  }

  let crossTerms = SKY_SH_CROSS * n.xyzz * n.yzzx;
  return vec4f(crossTerms.xy, 3.0 * zTerm, crossTerms.w) * (rgb[slot - 3u] * weight);
}

                                                                        
                                                                              
fn skyShDirection(p: vec2f, face: u32) -> vec3f {
  switch face {
    case 0u: { return vec3f(1.0, -p.y, -p.x); }
    case 1u: { return vec3f(-1.0, -p.y, p.x); }
    case 2u: { return vec3f(p.x, 1.0, p.y); }
    case 3u: { return vec3f(p.x, -1.0, -p.y); }
    case 4u: { return vec3f(p.x, -p.y, 1.0); }
    default: { return vec3f(-p.x, -p.y, -1.0); }
  }
}

fn skyShSourceDirection(n: vec3f) -> vec3f {
  if (skyShParams.cameraCube == 0u) { return n; }
                                                                          
                                                                       
  if (abs(n.x) >= max(abs(n.y), abs(n.z))) { return vec3f(n.x, n.y, -n.z); }
  return vec3f(-n.x, n.y, n.z);
}

fn skyShProjectTile(slot: u32, tile: u32) -> vec4f {
  let side = textureDimensions(skyShSource, 0).x;
  let axis = SKY_SH_TILES_PER_AXIS;
  let tileExtent = (side + axis - 1u) / axis;
  let start = vec2u(tile % axis, (tile / axis) % axis) * tileExtent;
  let end = min(vec2u(side), start + vec2u(tileExtent));
  let face = tile / (axis * axis);
  var partial = vec4f(0.0);
  for (var y = start.y; y < end.y; y += 1u) {
    for (var x = start.x; x < end.x; x += 1u) {
      let uv = (vec2f(f32(x), f32(y)) + 0.5) * (2.0 / f32(side)) - 1.0;
      let direction = skyShDirection(uv, face);
      let invLength = inverseSqrt(dot(direction, direction));
      let n = direction * invLength;
                                                                                  
      let weight = invLength * invLength * invLength;
      let rgb = textureSampleLevel(skyShSource, skyShSampler, skyShSourceDirection(n), 0.0).rgb;
      let valid = (rgb >= vec3f(0.0)) & (rgb <= vec3f(65504.0));
      partial += skyShPackedSample(slot, n, select(vec3f(0.0), rgb, valid), weight);
    }
  }
  return partial;
}

fn skyShFinish(slot: u32, partial: vec4f, solidAngle: f32) -> vec4f {
  let lanes = vec4f(partial.xyz, select(partial.w, 0.0, slot == 6u));
  return lanes * (12.5663706144 / max(solidAngle, 1e-12));
}

@vertex fn sky_sh_fullscreen(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  return vec4f(select(-1.0, 3.0, index == 1u), select(-1.0, 3.0, index == 2u), 0.0, 1.0);
}

@fragment fn sky_sh_project(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let pixel = vec2u(position.xy);
  return skyShProjectTile(pixel.x, pixel.y);
}

fn skyShReduceRow(slot: u32, row: u32, stride: u32) -> vec4f {
  let count = textureDimensions(skyShPartials, 0).y;
  let start = row * stride;
  var sum = vec4f(0.0);
  for (var i = start; i < min(start + stride, count); i += 1u) {
    sum += textureLoad(skyShPartials, vec2i(i32(slot), i32(i)), 0);
  }
  return sum;
}

@fragment fn sky_sh_reduce(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let pixel = vec2u(position.xy);
  return skyShReduceRow(pixel.x, pixel.y, SKY_SH_REDUCE_WIDTH);
}

@fragment fn sky_sh_finish(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let slot = u32(position.x);
  let rows = textureDimensions(skyShPartials, 0).y;
  let partial = skyShReduceRow(slot, 0u, rows);
  var solidAngle = partial.w;
  if (slot != 6u) { solidAngle = skyShReduceRow(6u, 0u, rows).w; }
  return skyShFinish(slot, partial, solidAngle);
}

@group(0) @binding(4) var<storage, read_write> skyShComputePartials: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> skyShCoefficients: SkyShPolynomial;
var<workgroup> skyShSolidAngle: f32;

@compute @workgroup_size(64)
fn sky_sh_compute_project(@builtin(global_invocation_id) id: vec3u) {
  if (id.x < SKY_SH_TILE_COUNT * SKY_SH_PACKED_VECTORS) {
    skyShComputePartials[id.x] = skyShProjectTile(
      id.x % SKY_SH_PACKED_VECTORS, id.x / SKY_SH_PACKED_VECTORS,
    );
  }
}

@compute @workgroup_size(SKY_SH_PACKED_VECTORS)
fn sky_sh_compute_reduce(@builtin(local_invocation_id) id: vec3u) {
  var partial = vec4f(0.0);
  for (var tile = 0u; tile < SKY_SH_TILE_COUNT; tile += 1u) {
    partial += skyShComputePartials[tile * SKY_SH_PACKED_VECTORS + id.x];
  }
  if (id.x == 6u) { skyShSolidAngle = partial.w; }
  workgroupBarrier();
  skyShCoefficients.terms[id.x] = skyShFinish(id.x, partial, skyShSolidAngle);
}
`,Vo=`#define_import_path forgeax_pbr::sky_sh_polynomial

struct SkyShPolynomial {
  terms: array<vec4f, 7>,
}

fn evaluateSkyPolynomial(packed: SkyShPolynomial, n: vec3f) -> vec3f {
  let linear = vec4f(n, 1.0);
  let quadratic = n.xyzz * n.yzzx;
  let axisDifference = n.x * n.x - n.y * n.y;
  let a = vec3f(dot(packed.terms[0], linear), dot(packed.terms[1], linear), dot(packed.terms[2], linear));
  let b = vec3f(dot(packed.terms[3], quadratic), dot(packed.terms[4], quadratic), dot(packed.terms[5], quadratic));
  return max(a + b + packed.terms[6].xyz * axisDifference, vec3f(0.0));
}
`,Ho=Vo.slice(Vo.indexOf(`
`)+1)+Bo,Uo=`@group(1) @binding(0) var scene: texture_2d<f32>;
@group(1) @binding(2) var<uniform> params: vec4<f32>;
@vertex fn vs_main(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let uv = vec2<f32>(f32((index << 1u) & 2u), f32(index & 2u));
  return vec4<f32>(uv * vec2<f32>(2.0, -2.0) + vec2<f32>(-1.0, 1.0), 0.0, 1.0);
}
@fragment fn fs_main(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  let color = max(textureLoad(scene, vec2<i32>(position.xy), 0).rgb, vec3<f32>(0.0));
                                                                           
                                                                             
  let luminance = min(dot(color, vec3<f32>(0.2126, 0.7152, 0.0722)), 65504.0);
  var weight = select(0.0, 1.0, luminance > params.x);
  if (params.y > 0.0) {
    weight = smoothstep(params.x, params.x + params.y, luminance);
  }
  return vec4<f32>(color * weight, 1.0);
}
`,Wo=`@group(1) @binding(0) var scene: texture_2d<f32>;

@vertex fn vs_main(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let uv = vec2<f32>(f32((index << 1u) & 2u), f32(index & 2u));
  return vec4<f32>(uv * vec2<f32>(2.0, -2.0) + vec2<f32>(-1.0, 1.0), 0.0, 1.0);
}
@fragment fn fs_main(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  let p = vec2<i32>(position.xy) * 2;
  let edge = vec2<i32>(textureDimensions(scene)) - 1;
  let a = textureLoad(scene, p, 0);
  let b = textureLoad(scene, min(p + vec2<i32>(1, 0), edge), 0);
  let c = textureLoad(scene, min(p + vec2<i32>(0, 1), edge), 0);
  let d = textureLoad(scene, min(p + 1, edge), 0);
  return (a + b + c + d) * 0.25;
}
`,Go=Uo,Ko=Wo,qo=[`#define_import_path forgeax_view::depth_of_field_tiles

const DOF_TILE_SIZE : i32 = 16;

fn dofReceiverTile(uv : vec2<f32>, internalSize : vec2<u32>) -> vec2<i32> {
  let pixel = clamp(vec2<i32>(uv * vec2<f32>(internalSize)), vec2<i32>(0), vec2<i32>(internalSize) - 1);
  return pixel / DOF_TILE_SIZE;
}

fn dofTileSides(
  mask : texture_2d<f32>, uv : vec2<f32>, internalSize : vec2<u32>,
) -> vec2<bool> {
  return textureLoad(mask, dofReceiverTile(uv, internalSize), 0).rg > vec2<f32>(0.0);
}

fn dofEligibleRadii(nearRadius : f32, farRadius : f32, side : f32) -> vec2<f32> {
                                                                     
                                                                     
  return vec2<f32>(
    select(0.0, nearRadius, side < 1.5 && nearRadius > 0.5),
    select(0.0, farRadius, (side < 0.5 || side >= 1.5) && farRadius > 2.0),
  );
}

fn dofTileRadius(coc : texture_2d<f32>, tile : vec2<i32>, side : f32) -> vec2<f32> {
  let first = tile * DOF_TILE_SIZE;
  let end = min(first + DOF_TILE_SIZE, vec2<i32>(textureDimensions(coc)));
  var nearRadius = 0.0;
  var farRadius = 0.0;
  for (var y = first.y; y < end.y; y += 1) {
    for (var x = first.x; x < end.x; x += 1) {
      let signedRadius = textureLoad(coc, vec2<i32>(x, y), 0).r;
      nearRadius = max(nearRadius, -signedRadius);
      farRadius = max(farRadius, signedRadius);
    }
  }
  let radius = dofEligibleRadii(nearRadius, farRadius, side);
                                                                            
  return ceil(radius) / 255.0;
}

fn dofTileHasInfluence(
  radii : texture_2d<f32>,
  tile : vec2<i32>,
  outputSize : vec2<f32>,
  maxRadius : f32,
) -> vec2<bool> {
  var result = textureLoad(radii, tile, 0).rg > vec2<f32>(0.0);
  if (all(result)) { return result; }
  let tileCount = vec2<i32>(textureDimensions(radii));
                                                                         
                                                                         
  let internalPerOutput = vec2<f32>(tileCount * DOF_TILE_SIZE) / outputSize;
                                                                        
                                                                         
  let padding = vec2<f32>(8.0);
  let reach = vec2<i32>(ceil(((maxRadius + 1.0) * internalPerOutput + padding) / f32(DOF_TILE_SIZE)));
  let first = max(tile - reach, vec2<i32>(0));
  let last = min(tile + reach, tileCount - 1);
  for (var y = first.y; y <= last.y; y += 1) {
    for (var x = first.x; x <= last.x; x += 1) {
      let source = vec2<i32>(x, y);
      let radius = round(textureLoad(radii, source, 0).rg * 255.0);
      let gap = vec2<f32>(max(abs(source - tile) - 1, vec2<i32>(0)) * DOF_TILE_SIZE);
      let nearBound = all(gap <= (radius.x + 1.0) * internalPerOutput + padding);
      let farBound = all(gap <= (radius.y + 1.0) * internalPerOutput + padding);
      result.x = result.x || (radius.x > 0.0 && nearBound);
      result.y = result.y || (radius.y > 0.0 && farBound);
      if (all(result)) { return result; }
    }
  }
  return result;
}
`.replace(/^#.*$/gm,``),`                                              
struct DepthOfFieldTileParams {
  optics : vec4<f32>,
  image : vec4<f32>,
  camera : vec4<f32>,
  reserved : vec4<f32>,
};

@group(0) @binding(0) var tileInput : texture_2d<f32>;
@group(0) @binding(1) var tileOutput : texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var<uniform> tileParams : DepthOfFieldTileParams;

var<workgroup> nearRadius : atomic<u32>;
var<workgroup> farRadius : atomic<u32>;

@compute @workgroup_size(8, 8)
fn reduce_tiles(
  @builtin(local_invocation_id) lane : vec3<u32>,
  @builtin(local_invocation_index) laneIndex : u32,
  @builtin(workgroup_id) group : vec3<u32>,
) {
                                                                       
                                                                      
  let tile = vec2<i32>(group.xy);
  let first = tile * DOF_TILE_SIZE + vec2<i32>(lane.xy) * 2;
  let last = vec2<i32>(textureDimensions(tileInput)) - 1;
  let a = textureLoad(tileInput, min(first, last), 0).r;
  let b = textureLoad(tileInput, min(first + vec2<i32>(1, 0), last), 0).r;
  let c = textureLoad(tileInput, min(first + vec2<i32>(0, 1), last), 0).r;
  let d = textureLoad(tileInput, min(first + 1, last), 0).r;
  let radius = dofEligibleRadii(-min(min(a, b), min(c, d)), max(max(a, b), max(c, d)), tileParams.image.z);
  if (radius.x > 0.0) { atomicMax(&nearRadius, u32(ceil(radius.x))); }
  if (radius.y > 0.0) { atomicMax(&farRadius, u32(ceil(radius.y))); }
  workgroupBarrier();
  if (laneIndex == 0u) {
    let bounds = vec2<f32>(f32(atomicLoad(&nearRadius)), f32(atomicLoad(&farRadius))) / 255.0;
    textureStore(tileOutput, tile, vec4<f32>(bounds, 0.0, 0.0));
  }
}

@compute @workgroup_size(8, 8)
fn expand_tiles(@builtin(global_invocation_id) id : vec3<u32>) {
  let tile = vec2<i32>(id.xy);
  if (any(id.xy >= textureDimensions(tileOutput))) { return; }
  let outputSize = max(vec2<f32>(tileParams.camera.z, tileParams.image.x), vec2<f32>(1.0));
  let sides = dofTileHasInfluence(tileInput, tile, outputSize, tileParams.image.y);
  textureStore(tileOutput, tile, vec4<f32>(select(vec2<f32>(0.0), vec2<f32>(1.0), sides), 0.0, 0.0));
}
`].join(`
`),Jo=`
#define_import_path forgeax_ray::field_visibility
struct FieldVisibilityGrid {
 originSpacing:vec4f, dimensionsCount:vec4u, ranges:vec4f,
 // Independent accepted source facts, never read back from the texture header.
 expected:vec4u
}
@group(1) @binding(4) var<uniform> fieldVisibilityGrid:FieldVisibilityGrid;
@group(1) @binding(5) var fieldVisibility:texture_3d<f32>;
@group(1) @binding(6) var sdfSceneTexture:texture_2d<u32>;
fn sdfSceneExpected()->vec4u {return fieldVisibilityGrid.expected;}
${gt}
${ct}
${Ft}

var<private> fieldCanonicalReadyCache:u32;
fn fieldCanonicalRowValid(row:u32)->bool {
 if(sdfInstanceMask(row)==0u){return true;}
 if(!sdfInstanceValid(row) || sdfInstanceWord(row,35u)!=0x40000000u ||
    sdfInstanceWord(row,20u)!=${S.sceneWords}u+row*${S.rowWords}u ||
    sdfSurfacePacket(row).valid==0u){return false;}
 return true;
}
fn fieldCanonicalValidateStride(lane:u32,stride:u32)->bool {
 let view=sdfSceneView();
 if(view.valid==0u){return false;}
 let directory=sdfSurfaceExpectedDirectory(sdfSceneRowLimit(),sdfSceneExpected());
 if(directory.valid==0u){return false;}
 for(var row=lane;row<sdfSceneRowLimit();row+=stride){
  if(!fieldCanonicalRowValid(row)){return false;}
 }
 return true;
}
fn fieldCanonicalSetReady(ready:bool) {
 fieldCanonicalReadyCache=select(2u,1u,ready);
}
fn fieldCanonicalSourceReady(remaining:ptr<function,u32>)->bool {
 if(fieldCanonicalReadyCache!=0u){return fieldCanonicalReadyCache==1u;}
 // The view compares the observed texture header to source-owner expectations
 // before exposing word fetches; the same directory policy also owns World.
 let view=sdfSceneView();
 if(view.valid==0u){fieldCanonicalReadyCache=2u;return false;}
 let directory=sdfSurfaceExpectedDirectory(sdfSceneRowLimit(),sdfSceneExpected());
 if(directory.valid==0u){fieldCanonicalReadyCache=2u;return false;}
 // Preserve the complete selected raw-word/packet domain before ANY box cull.
 // This pass pays each row once; the subsequent walk pays only its node work.
 for(var row=0u;row<sdfSceneRowLimit();row++){
  if(!sdfSurfaceCharge(remaining)){return false;}
  if(!fieldCanonicalRowValid(row)){fieldCanonicalReadyCache=2u;return false;}
 }
 fieldCanonicalReadyCache=1u;
 return true;
}

// Called once for the whole segment, only after the coarse march enters its
// near-surface ambiguity band. Only complete exclusion from Mesh leaf boxes
// proves clear. Possible boxes retain the coarse rejection, never a hit claim.
// Unqualified or exhausted work remains unknown.
fn fieldCanonicalVisibility(origin:vec3f,endpoint:vec3f,budget:u32)->f32 {
 var readyRemaining=max(budget,sdfSceneRowLimit()+1u);
 if(!fieldCanonicalSourceReady(&readyRemaining)){return -1.0;}
 var remaining=budget;
 let a=bitcast<vec3u>(origin);let b=bitcast<vec3u>(endpoint);
 let point=sdfIntervalVector(a,a);
 let delta=sdfIntervalVectorSubtract(sdfIntervalVector(b,b),point);
 if(!sdfIntervalVectorValid(point) || !sdfIntervalVectorValid(delta)){return -1.0;}
 let lower=bitcast<vec3u>(vec3f(delta.axis[0].lo,delta.axis[1].lo,delta.axis[2].lo));
 let upper=bitcast<vec3u>(vec3f(delta.axis[0].hi,delta.axis[1].hi,delta.axis[2].hi));
 let ray=SdfSurfaceRay(a,a,lower,upper,vec2u(0u,0x3f800000u),1u);
 let directory=sdfSurfaceExpectedDirectory(sdfSceneRowLimit(),sdfSceneExpected());
 let indexed=directory.indexed!=0u && directory.nodes>0u;
 let capacity=sdfInstanceRowCount();
 let first=directory.first+capacity*${S.candidateRowWords}u;
 let segLo=min(origin,endpoint);let segHi=max(origin,endpoint);
 let rowLimit=sdfSceneRowLimit();
 var cursor=0u;var visits=0u;
 loop {
  var row=0xffffffffu;
  if(indexed){
   if(cursor>=directory.nodes){break;}
   if(visits>=2u*capacity){return -1.0;}
   visits++;
   let at=first+cursor*${S.candidateNodeWords}u;
   let na=sdfSurfacePoolVector(at);let nb=sdfSurfacePoolVector(at+4u);
   let flags=na.w;let escape=nb.w;let leaf=(flags&0x80000000u)!=0u;
   if(escape<=cursor || escape>directory.nodes || (cursor==0u && escape!=directory.nodes) ||
      (flags&0x3ffffc00u)!=0u){return -1.0;}
   if((flags&0x40000000u)!=0u){
    if(!sdfInstanceFloatUsable(na.x) || !sdfInstanceFloatUsable(na.y) || !sdfInstanceFloatUsable(na.z) ||
       !sdfInstanceFloatUsable(nb.x) || !sdfInstanceFloatUsable(nb.y) || !sdfInstanceFloatUsable(nb.z)){return -1.0;}
    let boxLo=bitcast<vec3f>(na.xyz);let boxHi=bitcast<vec3f>(nb.xyz);
    if(any(boxLo>boxHi)){return -1.0;}
    if(any(boxHi<segLo) || any(boxLo>segHi)){cursor=escape;continue;}
   }
   if(leaf){
    row=flags&1023u;
    if(escape!=cursor+1u || row>=rowLimit){return -1.0;}
    cursor=escape;
   }else{cursor++;continue;}
  }else{
   if(cursor>=rowLimit){break;}
   row=cursor;cursor++;
  }
  if(sdfInstanceMask(row)==0u){continue;}
  let state=sdfSurfaceBoundsRow(row,ray,&remaining);
  if(state==1u){return 0.0;}
  if(state!=0u){return -1.0;}
 }
 return 1.0;
}
`;function J(e,t,n){return g({code:`ray-material-unsupported`,expected:`opaque or masked Standard Surface with explicit filtering and a qualified normal frame`,hint:`Repair the named material source or use a qualified profile; recook before tracing.`,detail:{material:e,source:t,requirement:n}})}function Yo(e,t=`ray-hit`){let n=[e.parameters,e.passes,e.surface,e.colorSpace];return JSON.stringify(t===`card-capture`?[`forgeax-material-card-v4`,...n]:n)}function Xo(e){let t=(e.passes?.find(e=>e.name.toLowerCase()===`forward`))?.program.moduleSlots?.surface??e.surface?.module,n=e.values?.alphaCutoff??e.parameters?.find(e=>e.name===`alphaCutoff`)?.default;return typeof n==`number`&&n>0||t!==void 0&&t!==`forgeax_material::default_standard_surface`}var Zo=/^(clearcoat|anisotropy|sheen|iridescence|diffuseTransmission|transmission|thickness|attenuation|bumpTexture|specularTexture|specularColorTexture|clipping)/,Qo=/^clearcoat/;function $o(e,t,n=`ray-hit`){let r=e.passes?.find(e=>e.name.toLowerCase()===`forward`),i=r?.program.module??`<missing-forward>`;if(r===void 0||![`forgeax_material::standard`,`forgeax::default-standard-pbr`].includes(i))return J(t,i,`Standard rigid Surface root`);if(r.renderState?.blend!==void 0||e.surface?.model===`single-layer-medium`)return J(t,i,`opaque coverage`);for(let r of e.parameters??[]){if(r.type!==`texture`&&o(r.type))return J(t,i,`2D textures`);if(Zo.test(r.name)&&!(n===`card-capture`&&Qo.test(r.name)))return J(t,i,`unsupported parameter ${r.name}`)}return es({...Object.fromEntries((e.parameters??[]).map(e=>[e.name,e.default])),...e.values},t,i)}function es(e,t,n){for(let r of[`alphaHash`,`triplanarSpace`,`normalMapSpace`])if(typeof e[r]==`number`&&e[r]!==0)return J(t,n,r);for(let r of Object.values(e))if(typeof r==`number`&&!Number.isFinite(Math.fround(r))||Array.isArray(r)&&!r.every(e=>typeof e==`number`&&Number.isFinite(Math.fround(e))))return J(t,n,`finite numeric values`);let r=e.profileShapeMm;if(typeof e.scatterMask==`number`&&e.scatterMask>0&&Array.isArray(r)&&r.some(e=>typeof e==`number`&&e>0))return J(t,n,`screen-space subsurface diffusion`);let i=e.baseColor;return Array.isArray(i)&&i.length>3&&i[3]!==1&&!(Number(e.alphaCutoff)>0)?J(t,n,`baseColor opacity`):f(void 0)}var ts=`#define_import_path forgeax_view::common

struct ReconstructedDepthSurface {
  position : vec3<f32>,
  normal : vec3<f32>,
};

fn depthSurfaceCameraFacing(worldViewProj : mat4x4<f32>, orthographic : bool) -> vec3<f32> {
  let perspective = -vec3<f32>(worldViewProj[0].w, worldViewProj[1].w, worldViewProj[2].w);
  let parallel = vec3<f32>(worldViewProj[0].z, worldViewProj[1].z, worldViewProj[2].z);
  return normalize(select(perspective, parallel, orthographic));
}

fn depthSurfacePosition(pixel : vec2<f32>, inverseExtent : vec2<f32>, deviceZ : f32,
    inverseProjection : mat4x4<f32>) -> vec3<f32> {
  let ndc = (pixel + 0.5) * inverseExtent * vec2<f32>(2.0, -2.0) + vec2<f32>(-1.0, 1.0);
  let p = inverseProjection * vec4<f32>(ndc, deviceZ, 1.0);
  return p.xyz / p.w;
}

                                                                          
                                                           
fn depthSurfaceSlope(source : texture_depth_2d, pixel : vec2<i32>, axis : vec2<i32>,
    extent : vec2<i32>, center : f32) -> f32 {
  let previous = pixel - axis;
  let next = pixel + axis;
  let previousDepth = textureLoad(source, clamp(previous, vec2<i32>(0), extent - 1), 0);
  let nextDepth = textureLoad(source, clamp(next, vec2<i32>(0), extent - 1), 0);
  let previousValid = all(previous >= vec2<i32>(0)) && previousDepth > 0.0;
  let nextValid = all(next < extent) && nextDepth > 0.0;
  let d0 = center - previousDepth;
  let d1 = nextDepth - center;
  return select(
    select(0.0, d1, nextValid), d0,
    previousValid && (!nextValid || abs(d0) <= abs(d1)),
  );
}

fn reconstructDepthSurface(source : texture_depth_2d, pixel : vec2<i32>, deviceZ : f32,
    inverseProjection : mat4x4<f32>, fallbackNormal : vec3<f32>) -> ReconstructedDepthSurface {
  let extent = vec2<i32>(textureDimensions(source));
  let inverseExtent = 1.0 / vec2<f32>(extent);
  let dx = depthSurfaceSlope(source, pixel, vec2<i32>(1, 0), extent, deviceZ);
  let dy = depthSurfaceSlope(source, pixel, vec2<i32>(0, 1), extent, deviceZ);
  let centerPixel = vec2<f32>(pixel);
  let center = depthSurfacePosition(centerPixel, inverseExtent, deviceZ, inverseProjection);
  let right = depthSurfacePosition(centerPixel + vec2<f32>(1.0, 0.0), inverseExtent,
    max(deviceZ + dx, 1e-8), inverseProjection);
  let down = depthSurfacePosition(centerPixel + vec2<f32>(0.0, 1.0), inverseExtent,
    max(deviceZ + dy, 1e-8), inverseProjection);
  let normal = cross(down - center, right - center);
  let length2 = dot(normal, normal);
  return ReconstructedDepthSurface(center,
    select(fallbackNormal, normal * inverseSqrt(max(length2, 1e-20)), length2 > 1e-20));
}

                                                                               
                                                                            
                                                                                
fn sampleMaterialTextureLinear(
  texture : texture_2d<f32>,
  textureSampler : sampler,
  uv : vec2<f32>,
  uvScale : vec2<f32>,
) -> vec4<f32> {
  return textureSample(texture, textureSampler, uv * uvScale);
}

                                                                         
                                                                         
fn sampleMaterialTexture(
  texture : texture_2d<f32>,
  textureSampler : sampler,
  uv : vec2<f32>,
  uvScale : vec2<f32>,
) -> vec4<f32> {
  return sampleMaterialTextureLinear(texture, textureSampler, uv, uvScale);
}

                                                                                 
                                                                               
                                
fn sampleMaterialTextureBiased(
  texture : texture_2d<f32>,
  textureSampler : sampler,
  uv : vec2<f32>,
  uvScale : vec2<f32>,
) -> vec4<f32> {
  return textureSampleBias(texture, textureSampler, uv * uvScale, view.surfaceMipBias.x);
}

                                                                         
                                                                       
fn clampLinearHdr(color : vec3<f32>) -> vec3<f32> {
  return clamp(color, vec3<f32>(0.0), vec3<f32>(65504.0));
}

                                                                            
                                                                       
                                                                        
                                                                              
                                                                           
                                                                                
fn linearToSrgbOetf(color : vec3<f32>) -> vec3<f32> {
  let safe = max(color, vec3<f32>(0.0));
  let high = pow(safe, vec3<f32>(0.41666)) * vec3<f32>(1.055) - vec3<f32>(0.055);
  let low = safe * vec3<f32>(12.92);
  return select(high, low, safe <= vec3<f32>(0.0031308));
}

                                                                            
                                                                              
                                                                        
                                                                          
fn hash32(value : u32) -> u32 {
  var hash = value;
  hash = (hash ^ 61u) ^ (hash >> 16u);
  hash = hash + (hash << 3u);
  hash = hash ^ (hash >> 4u);
  hash = hash * 668265261u;
  hash = hash ^ (hash >> 15u);
  return hash;
}

fn ditherNoise(pixelPosition : vec2<f32>) -> f32 {
  let pixel = vec2<u32>(pixelPosition);
  let seed = (pixel.x * 1973u) ^ (pixel.y * 9277u) ^ 89173u;
  return f32(hash32(seed) & 1023u) / 1023.0;
}

fn ditherUnorm8(value : vec3<f32>, pixelPosition : vec2<f32>) -> vec3<f32> {
  let noise = ditherNoise(pixelPosition);
  var shift = vec3<f32>(0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0);
  shift = mix(2.0 * shift, -2.0 * shift, noise);
  return clamp(value + shift, vec3<f32>(0.0), vec3<f32>(1.0));
}

                                                                                         
  
                                                                      
                                                                          
                                                                      
                                                                       
  
                                                                          
                                                                            
                                                                           
                                                                          
                                                                          
                                                         

                                                                            
                                                                               
                                                                          
                                                                             
                                                                              
                                                                                                   
                                                                   
                                                                                                                                                                                                                      
struct AtmosphereMedium {
  originRadius: vec4<f32>,                                            
  rayleigh: vec4<f32>,                                        
  mie: vec4<f32>,                                                    
  absorption: vec4<f32>,                               
  ground: vec4<f32>,                                           
  geometry: vec4<f32>,                                                            
};
struct View {
  worldViewProj   : mat4x4<f32>,
  lightDir        : vec3<f32>,
  lightingChannels : u32,
  lightColor      : vec3<f32>,
  viewportWidth   : f32,
  cameraPos       : vec3<f32>,
  viewportHeight  : f32,
  lightViewProj_A : mat4x4<f32>,
  inverseViewProj : mat4x4<f32>,
  lightViewProj_B : mat4x4<f32>,
  lightViewProj_C : mat4x4<f32>,
  lightViewProj_D : mat4x4<f32>,
  splitPlanes     : array<vec4<f32>,4>,
  cascadeCount    : f32,
  cascadeBlend    : f32,
  depthBias       : f32,
  normalBias      : f32,
  directionalShadowFilter : vec4<f32>,
                                                                      
                                                                            
                                                                                             
                                                                               
                                                                                  
  spotLightViewProj : array<mat4x4<f32>, 4>,
  temporalCurrentViewProj : mat4x4<f32>,
  temporalPreviousViewProj : mat4x4<f32>,
                                                                               
  temporalProjection : vec4<f32>,
                                                                          
                                                                           
  temporalPreviousCameraPos : vec4<f32>,
                                                                               
                                                                               
  ssrParams : vec4<f32>,
                                                                            
                                                                         
                                                                           
  cloudShadowOrigin : vec4<f32>,                                                                        
  cloudShadowRight : vec4<f32>,                                                                            
  cloudShadowUp : vec3<f32>,
                                                                                                  
                                                                                  
  sunSourceRadius : f32,
  cloudShadowProjection : vec4<f32>,                                                
  clippingPlanes : array<vec4<f32>, 6>,
  clippingControl : vec4<f32>,
                                                                               
                                                                                              
                                                                        
  fogColorDensity : vec4<f32>,
  fogHeightOpacity : vec4<f32>,
  atmosphere : AtmosphereMedium,
                                                                                      
                                                                             
  atmosphereControl : vec4<f32>,
                                                                            
                                                                
                                                                          
                                                                     
                                                                               
                                                                 
  fogSky : vec4<f32>,
                                                                              
  ssrQuality : vec4<f32>,
                                                                                     
  subsurfaceProfiles : array<vec4<u32>, 4>,
                                                                              
                                                     
  groundSolar : vec4<f32>,
                                                                             
                                                                            
                      
  surfaceMipBias : vec4<f32>,
};

                                                                        
fn screenSpaceReflectionRoughnessFade(roughness: f32, maxRoughness: f32, glossy: bool) -> f32 {
  if (!(maxRoughness > 0.0)) { return 0.0; }
  let slope = select(4.0, 2.0, glossy) / maxRoughness;
  return clamp(2.0 - roughness * slope, 0.0, 1.0);
}

fn sampleSsrSceneColor(source: texture_2d<f32>, uv: vec2f) -> vec3f {
  let size = textureDimensions(source, 0);
  let position = clamp(uv * vec2f(size) - 0.5, vec2f(0.0), vec2f(size - 1u));
  let lower = vec2i(floor(position));
  let upper = min(lower + 1, vec2i(size) - 1);
  let f = fract(position);
  let a = mix(textureLoad(source, lower, 0).rgb, textureLoad(source, vec2i(upper.x, lower.y), 0).rgb, f.x);
  let b = mix(textureLoad(source, vec2i(lower.x, upper.y), 0).rgb, textureLoad(source, upper, 0).rgb, f.x);
  return mix(a, b, f.y);
}

                                                                             
                                 
struct Mesh {
  worldFromLocal : mat4x4<f32>,
#if STORAGE_BUFFER_AVAILABLE == true
  previousWorldFromLocal : mat4x4<f32>,
                                                                              
                                                                              
                                                    
  temporal : vec4<f32>,
#endif
                                                                           
  surface : vec4<u32>,
                                                                
                                                                              
  spriteRegion : vec4<f32>,
  drawParameters : vec4<f32>,
  drawParametersExtra : vec4<f32>,
};

                                                                             
                                                                             
                                                                                
                                                                              
struct GpuScenePrimitive {
  generation: u32,
  flags: u32,
  transformIndex: u32,
  materialIndex: u32,
  instanceStart: u32,
  instanceCount: u32,
  sourceIndex: u32,
  localBoundsMin: vec3<f32>,
  lightingChannels: u32,
  localBoundsMax: vec4<f32>,
};

struct GpuSceneInstance {
  primitiveIndex: u32,
  transformIndex: u32,
  customDataStart: u32,
  flags: u32,
};

struct GpuSceneTransform {
  currentWorld: mat4x4<f32>,
  previousIndex: u32,
  stamp: u32,
};

                                                                            
                                                                            
const GPU_SCENE_PRIMITIVE_REACTIVE : u32 = 8u;
const GPU_SCENE_PRIMITIVE_MOTION_INVALID : u32 = 16u;
                                                  
const GPU_SCENE_PRIMITIVE_NO_SHADOW_RECEIVE : u32 = 32u;
const GPU_SCENE_PRIMITIVE_CAPSULE_SHADOW : u32 = 128u;
const GPU_SCENE_PRIMITIVE_NO_SHADOW_CAST : u32 = 256u;

                                                                    
fn meshMotionValid(flags : f32) -> bool { return (u32(flags) & 1u) != 0u; }
fn meshReceivesShadows(flags : f32) -> bool { return (u32(flags) & 2u) == 0u; }
fn meshGBufferObjectFlags(flags : u32) -> u32 {
  return select(1u, 0u, (flags & 4u) != 0u) | select(0u, 2u, (flags & 8u) != 0u);
}

                                                                          
                                                                                
fn transformNormal(worldFromLocal: mat4x4<f32>, normal: vec3<f32>) -> vec3<f32> {
  let a = worldFromLocal[0].xyz;
  let b = worldFromLocal[1].xyz;
  let c = worldFromLocal[2].xyz;
  let cof0 = cross(b, c);
  let cof1 = cross(c, a);
  let cof2 = cross(a, b);
  let det = dot(a, cof0);
  if (abs(det) < 1e-8) { return normal; }
  return (cof0 * normal.x + cof1 * normal.y + cof2 * normal.z) / det;
}

                                                                        
                                                                           
                                                                            
fn directionalShadowCasterBias(cosine: f32, worldTexel: f32, depthSpan: f32) -> f32 {
  let slope = min(sqrt(max(0.0, 1.0 - cosine * cosine)) / max(cosine, 0.00001), 2.875);
  return min(0.1, (0.5 + 2.0 * slope) * worldTexel / max(depthSpan, 0.00001));
}

                                                                               
                                                                             
                                                                        
struct ProbeBlendRecord {
  objectKey         : f32,
  generation        : f32,
  localBlendFraction : f32,
  flags             : f32,
  shPreblend        : array<vec4<f32>, 9>,
};

                                                                             
                                                                             
                                                     
  
                                                                
                                  
                                                                        
                                                                          
                                                                  
                                                                           
                                                                      
  
                                                                       
                                  
                                  
                                             
                                                              
                                         
                                                                      
                                                          
                           
                                                                         
                                                                           
                                                                
                                                                           
                                           
                                          
  
                                                                     
                                                                      
                                                                
                                                                 
                                                              
                                                                              
                                                                               
                            
  
struct DirectLightSlot {
  position            : vec4<f32>,                                  
  colorTimesIntensity : vec4<f32>,                                                              
  direction           : vec4<f32>,                                            
  auxiliary           : vec4<f32>,                             
  metadata : vec4<u32>,
  channels : vec4<u32>,                                                                                            
};

@group(0) @binding(0) var<uniform> view : View;

fn viewDirectionToCamera(worldPosition : vec3<f32>) -> vec3<f32> {
                                                                             
                                                                           
  return normalize(select(view.cameraPos - worldPosition,
    view.inverseViewProj[2].xyz, view.temporalProjection.z > 0.5));
}

fn view_atmosphere_fast_ap(v: View) -> bool {
                                                                     
  return (u32(v.atmosphereControl.w) & 16u) != 0u;
}

fn view_atmosphere_fast_ap_samples(v: View, slice: u32) -> u32 {
  return max(1u,u32(ceil(f32(slice+1u)*max(-v.atmosphereControl.x,1.0))));
}

fn view_atmosphere_affects_height_fog(v: View) -> bool {
  return (u32(v.atmosphereControl.w) & 8u) == 0u;
}

fn view_atmosphere_aerial_enabled(v: View) -> bool {
  return (u32(v.atmosphereControl.w) & 1u) != 0u;
}

fn view_atmosphere_ue5(v: View) -> bool {
  return (u32(v.atmosphereControl.w) & 4u) != 0u;
}

fn view_atmosphere_light_enabled(v: View) -> bool {
  return (u32(v.atmosphereControl.w) & 2u) != 0u;
}

fn view_atmosphere_light_direction(v: View) -> vec3<f32> {
#ifdef ATMOSPHERE_AVAILABLE
  if view_atmosphere_light_enabled(v) { return normalize(-v.lightDir); }
#endif
  return vec3<f32>(0.0);
}

                                                                                      
                                                                            
                                                                        
                                                                            
  
                                                                                      
                                                                            
                                                                           
                                                                         
                                                                              
                                                         
                                                                         
                                                                        
                                                                  
@group(0) @binding(3) var shadowMap       : texture_depth_2d_array;
@group(0) @binding(4) var shadowSampler   : sampler_comparison;
                                                                                      
                                                                             
                                                                             
                                                                         
                                                                         
                                                                       
                                                                   
  
                                      
                                                                     
                                                             
                                                             
                                        
  
                                       
                                                                        
                                                                           
                                                                           
                                                                           
                                                                           
#ifdef POINT_SHADOW_AVAILABLE
@group(0) @binding(5) var shadowAtlas : texture_depth_cube_array;
@group(0) @binding(6) var<uniform> shadowParams : array<vec4<f32>, 16>;
#endif

                                                                          
                                                                       
                                                                         
                                                                            
                                                                        
                                                                        
                                                                        
                                                                  
  
                                                                     
                                                                      
                                                                        
                                                                 
                                                                          
                                                                               
                                                                            
                                                                      
                                                                             
                                                                               
                                                                           
                                                                             
                                                                      
                                                                            
                         
struct ShadowCasterCascade {
  index : u32,
                                                                          
                                                                             
                                                            
  isSpot : u32,
                                                       
                                                                           
                                                                              
                                                                            
                                                                        
                                          
                                                                               
  clampNear : u32,
  shadowCasterPadC : u32,
                                                                         
                                                                            
                                                  
  spotLightViewProj : mat4x4<f32>,
};
@group(0) @binding(7) var<uniform> shadowCasterCascade : ShadowCasterCascade;

                                                                        
                                                                            
                                                                          
                                                   
  
                                                                             
                                                                              
                                                                              
                                                                               
                                                                               
                                                                      
                                                              
  
                                                                          
                                                                              
                                                                                
                                                                              
                                                                                 
                                                                                
                                                                              
@group(0) @binding(8) var spotShadowMap : texture_depth_2d_array;
                                                                      
                                                                           
                                                                          
                                                              
#ifdef EXTENDED_LIGHTING_AVAILABLE
@group(0) @binding(9) var spotModifierSampler : sampler;
@group(0) @binding(11) var iesProfileTexture : texture_2d_array<f32>;
@group(0) @binding(12) var cookieTexture : texture_2d_array<f32>;
@group(0) @binding(13) var ltcLambertTexture : texture_2d<f32>;
@group(0) @binding(14) var ltcGgxTexture : texture_2d<f32>;
                                                                             
                                                                             
                                                             
@group(0) @binding(15) var<uniform> cookieMatrices : array<mat4x4<f32>, 32>;
#endif
#ifdef PROJECTOR_AVAILABLE
#if EXTENDED_LIGHTING_AVAILABLE == false
                                                                          
                                                                           
                                                                            
                                                                           
                                                                            
                                                                             
                                                             
@group(0) @binding(11) var projectorTexture : texture_2d<f32>;
@group(0) @binding(12) var projectorSampler : sampler;
#endif
#endif
#ifdef GPU_DRIVEN_SCENE_INDEX_AVAILABLE
                                                                        
@group(3) @binding(9) var<storage, read> sceneTransforms : array<GpuSceneTransform>;
#else
#ifdef GPU_SCENE_DIRECT
#if STORAGE_BUFFER_AVAILABLE == true
                                                            
@group(3) @binding(9) var<storage, read> sceneTransforms : array<GpuSceneTransform>;
#else
                                                                                  
@group(2) @binding(0) var<uniform> meshes : array<Mesh, 128>;
#endif
#else
#if STORAGE_BUFFER_AVAILABLE == true
@group(2) @binding(0) var<storage, read> meshes : array<Mesh>;
#else
@group(2) @binding(0) var<uniform> meshes : array<Mesh, 128>;
#endif
#endif
#endif

                                                                            
                                                                    
                                                                    
                                                                         
                                                                     
                                                                     
                                                              
                                                        
                                                         
  
                                                                        
                                                                      
                                                            
  
                                                                          
                                                               
                                                                      
                                                                  
                                                                       
                                                                      
                                                                        
                                                                       
                                                                       
                                                              
                                                                     
                                
  
                                               
                                                 
                                                                       
                   
struct InstanceData {
  localFromInstance : mat4x4<f32>,
#if STORAGE_BUFFER_AVAILABLE == true
  previousLocalFromInstance : mat4x4<f32>,
#endif
#if PER_INSTANCE_REGION == true
                                                                         
                                                                      
                                                                      
                                                                       
                                                                      
                                                              
  region : vec4<f32>,
#endif
};

#ifdef GPU_DRIVEN_SCENE_INDEX_AVAILABLE
@group(3) @binding(0) var<storage, read> sceneInstances : array<GpuSceneInstance>;
                                                                         
          
@group(3) @binding(6) var<storage, read> scenePrimitives : array<GpuScenePrimitive>;
                                                                             
                                                                                          
@group(3) @binding(8) var<storage, read> sceneMorphInputs : array<u32>;

                                                                        
                                                                                    
fn sceneIndexMorphChannelCount(mask : u32) -> u32 {
                                                                              
                                                                                
  return (mask & 1u) + ((mask >> 1u) & 1u) + ((mask >> 2u) & 1u);
}

fn sceneIndexMorphAttribute(instanceRow : u32, vertex : u32, channel : u32, value : vec3<f32>) -> vec3<f32> {
  let row = sceneInstances[instanceRow].customDataStart;
  if (row == 0u) { return value; }
  let vertexCount = sceneMorphInputs[row];
  let mask = sceneMorphInputs[row + 3u];
  if (vertex >= vertexCount || (mask & channel) == 0u) { return value; }
  let targetCount = sceneMorphInputs[row + 1u];
  let deltas = sceneMorphInputs[row + 2u];
  let channels = sceneIndexMorphChannelCount(mask);
  let stride = channels * 3u + select(0u, 1u, (mask & 4u) != 0u);
  let lane = sceneIndexMorphChannelCount(mask & (channel - 1u));
  var morphed = value;
  for (var t = 0u; t < targetCount; t += 1u) {
    let weight = bitcast<f32>(sceneMorphInputs[row + 4u + t]);
    let at = deltas + (t * vertexCount + vertex) * stride + lane * 3u;
    morphed += weight * bitcast<vec3<f32>>(vec3<u32>(
      sceneMorphInputs[at], sceneMorphInputs[at + 1u], sceneMorphInputs[at + 2u]));
  }
  return morphed;
}

fn sceneIndexMorphPosition(instanceRow : u32, vertex : u32, position : vec3<f32>) -> vec3<f32> {
  return sceneIndexMorphAttribute(instanceRow, vertex, 1u, position);
}

fn sceneIndexMorphNormal(instanceRow : u32, vertex : u32, normal : vec3<f32>) -> vec3<f32> {
  return sceneIndexMorphAttribute(instanceRow, vertex, 2u, normal);
}

fn sceneIndexMorphTangent(instanceRow : u32, vertex : u32, tangent : vec4<f32>) -> vec4<f32> {
  let xyz = sceneIndexMorphAttribute(instanceRow, vertex, 4u, tangent.xyz);
  let row = sceneInstances[instanceRow].customDataStart;
  if (row == 0u) { return tangent; }
  let count = sceneMorphInputs[row];
  let mask = sceneMorphInputs[row + 3u];
  if (vertex >= count || (mask & 4u) == 0u) { return tangent; }
  let stride = sceneIndexMorphChannelCount(mask) * 3u + 1u;
  var w = tangent.w;
  for (var t = 0u; t < sceneMorphInputs[row + 1u]; t++) {
    let at = sceneMorphInputs[row + 2u] + (t * count + vertex + 1u) * stride - 1u;
    w += bitcast<f32>(sceneMorphInputs[row + 4u + t]) * bitcast<f32>(sceneMorphInputs[at]);
  }
  return vec4<f32>(xyz, w);
}

                                                                             
                                                                          
const SCENE_INDEX_LOCAL_IDENTITY = mat4x4<f32>(
  vec4<f32>(1.0, 0.0, 0.0, 0.0),
  vec4<f32>(0.0, 1.0, 0.0, 0.0),
  vec4<f32>(0.0, 0.0, 1.0, 0.0),
  vec4<f32>(0.0, 0.0, 0.0, 1.0),
);

struct SceneIndexDraw {
  world : mat4x4<f32>,
  previousWorld : mat4x4<f32>,
                                                                        
  temporal : vec2<f32>,
                                                                     
  probe : vec2<u32>,
  receivesShadows : bool,
  gbufferObjectFlags : u32,
  lightingChannels : u32,
};

                                                                      
                                                                          
                                                                           
                                                                               
                                                                          
                                              
fn sceneTransformPrevious(row : GpuSceneTransform, frame : u32) -> mat4x4<f32> {
  if (row.stamp == frame) {
    return sceneTransforms[row.previousIndex].currentWorld;
  }
  return row.currentWorld;
}

                                                                              
fn sceneIndexCurrentWorld(instanceRow : u32) -> mat4x4<f32> {
  let instance = sceneInstances[instanceRow];
  let primitive = scenePrimitives[instance.primitiveIndex];
  let world = sceneTransforms[primitive.transformIndex].currentWorld;
  if (instance.transformIndex == 0u) { return world; }
  return world * sceneTransforms[instance.transformIndex].currentWorld;
}

fn sceneIndexDraw(instanceRow : u32) -> SceneIndexDraw {
  let instance = sceneInstances[instanceRow];
  let primitive = scenePrimitives[instance.primitiveIndex];
  let root = sceneTransforms[primitive.transformIndex];
  let frame = sceneTransforms[0].stamp;
  var draw : SceneIndexDraw;
  draw.world = root.currentWorld;
  draw.previousWorld = sceneTransformPrevious(root, frame);
  if (instance.transformIndex != 0u) {
    let local = sceneTransforms[instance.transformIndex];
    draw.world = root.currentWorld * local.currentWorld;
    draw.previousWorld = draw.previousWorld * sceneTransformPrevious(local, frame);
  }
  let pulses = select(0u, primitive.flags, root.stamp == frame);
  draw.temporal = vec2<f32>(
    select(0.0, 1.0, (pulses & GPU_SCENE_PRIMITIVE_REACTIVE) != 0u),
    select(1.0, 0.0, (pulses & GPU_SCENE_PRIMITIVE_MOTION_INVALID) != 0u),
  );
  draw.probe = vec2<u32>(primitive.sourceIndex + 1u, primitive.generation);
  draw.lightingChannels = primitive.lightingChannels;
  draw.receivesShadows = (primitive.flags & GPU_SCENE_PRIMITIVE_NO_SHADOW_RECEIVE) == 0u;
  draw.gbufferObjectFlags = select(1u, 0u, (primitive.flags & GPU_SCENE_PRIMITIVE_NO_SHADOW_CAST) != 0u) |
    select(0u, 2u, (primitive.flags & GPU_SCENE_PRIMITIVE_CAPSULE_SHADOW) != 0u);
  return draw;
}
#else
#ifdef GPU_SCENE_DIRECT
                                                                                
                                                                               
                                               
#if STORAGE_BUFFER_AVAILABLE == true
@group(3) @binding(0) var<storage, read> sceneInstances : array<GpuSceneInstance>;
@group(3) @binding(6) var<storage, read> scenePrimitives : array<GpuScenePrimitive>;

fn sceneInstanceRow(row : u32) -> GpuSceneInstance {
  return sceneInstances[row];
}

                                     
fn scenePrimitiveRoot(row : u32) -> vec2<u32> {
  let primitive = scenePrimitives[row];
  return vec2<u32>(primitive.flags, primitive.transformIndex);
}

fn sceneTransformRow(row : u32) -> GpuSceneTransform {
  return sceneTransforms[row];
}
#else
                                                                         
                                                              
@group(3) @binding(0) var sceneInstanceTable : texture_2d<u32>;
@group(3) @binding(6) var scenePrimitiveTable : texture_2d<u32>;
@group(3) @binding(7) var sceneTransformTable : texture_2d<u32>;

fn sceneTableTexel(table : texture_2d<u32>, texel : u32) -> vec4<u32> {
  let width = textureDimensions(table).x;
  return textureLoad(table, vec2<i32>(i32(texel % width), i32(texel / width)), 0);
}

fn sceneInstanceRow(row : u32) -> GpuSceneInstance {
  let texel = sceneTableTexel(sceneInstanceTable, row);
  return GpuSceneInstance(texel.x, texel.y, texel.z, texel.w);
}

                                                                            
fn scenePrimitiveRoot(row : u32) -> vec2<u32> {
  let texel = sceneTableTexel(scenePrimitiveTable, row * 4u);
  return vec2<u32>(texel.y, texel.z);
}

fn sceneTransformRow(row : u32) -> GpuSceneTransform {
  let first = row * 5u;
  let world = mat4x4<f32>(
    bitcast<vec4<f32>>(sceneTableTexel(sceneTransformTable, first)),
    bitcast<vec4<f32>>(sceneTableTexel(sceneTransformTable, first + 1u)),
    bitcast<vec4<f32>>(sceneTableTexel(sceneTransformTable, first + 2u)),
    bitcast<vec4<f32>>(sceneTableTexel(sceneTransformTable, first + 3u)),
  );
  let tail = sceneTableTexel(sceneTransformTable, first + 4u);
  return GpuSceneTransform(world, tail.x, tail.y);
}
#endif

struct SceneIndexDraw {
  world : mat4x4<f32>,
  previousWorld : mat4x4<f32>,
                                                                        
  temporal : vec2<f32>,
};

fn sceneTransformPrevious(row : GpuSceneTransform, frame : u32) -> mat4x4<f32> {
  if (row.stamp == frame) {
    return sceneTransformRow(row.previousIndex).currentWorld;
  }
  return row.currentWorld;
}

fn sceneIndexDraw(instanceRow : u32) -> SceneIndexDraw {
  let instance = sceneInstanceRow(instanceRow);
  let primitive = scenePrimitiveRoot(instance.primitiveIndex);
  let root = sceneTransformRow(primitive.y);
  let frame = sceneTransformRow(0u).stamp;
  var draw : SceneIndexDraw;
  draw.world = root.currentWorld;
  draw.previousWorld = sceneTransformPrevious(root, frame);
  if (instance.transformIndex != 0u) {
    let local = sceneTransformRow(instance.transformIndex);
    draw.world = root.currentWorld * local.currentWorld;
    draw.previousWorld = draw.previousWorld * sceneTransformPrevious(local, frame);
  }
  let pulses = select(0u, primitive.x, root.stamp == frame);
  draw.temporal = vec2<f32>(
    select(0.0, 1.0, (pulses & GPU_SCENE_PRIMITIVE_REACTIVE) != 0u),
    select(1.0, 0.0, (pulses & GPU_SCENE_PRIMITIVE_MOTION_INVALID) != 0u),
  );
  return draw;
}
#else
#if STORAGE_BUFFER_AVAILABLE == true
@group(3) @binding(0) var<storage, read> instances : array<InstanceData>;
#else
@group(3) @binding(0) var<uniform> instances : array<InstanceData, 128>;
#endif
#endif
#endif

                                                                               
                                                      
                                      
                                            
                                          
                                                                    
                                                                    
                                                                   
                                                     
  
                                                                      
                          
                                                                        
                                     
      
  
                      
                                                                           

struct FullscreenOutput {
  @builtin(position) position : vec4<f32>,
  @location(0) uv : vec2<f32>,
};

fn fullscreen_triangle(vertex_index : u32) -> FullscreenOutput {
  var x : f32 = -1.0;
  var y : f32 = -1.0;
  if (vertex_index == 1u) {
    x = 3.0;
  }
  if (vertex_index == 2u) {
    y = 3.0;
  }
  let u : f32 = (x + 1.0) * 0.5;
  let v : f32 = 1.0 - (y + 1.0) * 0.5;
  var out : FullscreenOutput;
  out.position = vec4<f32>(x, y, 0.0, 1.0);
  out.uv = vec2<f32>(u, v);
  return out;
}

                                                                              
                                                                        
fn applyLodCoverage(position : vec2<f32>, fade : f32) {
  let noise = fract(52.9829189 * fract(dot(floor(position), vec2<f32>(0.06711056, 0.00583715))));
  if (fade > 0.0 && noise < fade) { discard; }
  if (fade < 0.0 && noise >= -fade) { discard; }
}

#ifdef ATMOSPHERE_AVAILABLE
@group(0) @binding(18) var atmosphereTransmittance: texture_2d<f32>;
@group(0) @binding(19) var atmosphereMultiple: texture_2d<f32>;
@group(0) @binding(20) var atmosphereAerialLuminance: texture_3d<f32>;
@group(0) @binding(21) var atmosphereAerialTransmittance: texture_3d<f32>;
@group(0) @binding(23) var atmosphereDistantSkyLight: texture_2d<f32>;
@group(0) @binding(25) var<storage, read> atmosphereDistantSkyBuffer: vec4f;
#endif

                                                                                 
fn lightingChannelsMatch(light : u32, receiver : u32) -> bool {
  return (light & receiver) != 0u;
}

                                                          
@group(0) @binding(29) var forwardScreenSurface: texture_2d<f32>;
`,ns=`#define_import_path forgeax_view::motion_blur

#import forgeax_view::common::FullscreenOutput
#import forgeax_view::common::fullscreen_triangle
#import forgeax_scene_temporal::{unpackSceneTemporalV1}

                                                                       
                                                                           
                                                                                    
struct MotionBlurParams {
  shutterAngle : f32,
  maxRadiusPixels : f32,
  sampleCount : u32,
  reset : u32,
  targetFps : f32,
  exposureScale : f32,
  frameDeltaSeconds : f32,
  flags : u32,
};

                                                                               
                                                                             
                                                          
struct MotionBlurTemporalSample {
  motionUv : vec2<f32>,
  viewDepth : f32,
  reactive : f32,
  validDepth : bool,
  motionValid : bool,
};

@group(1) @binding(0) var currentColor : texture_2d<f32>;
@group(1) @binding(1) var linearSampler : sampler;
@group(1) @binding(2) var<uniform> params : MotionBlurParams;
@group(1) @binding(3) var sceneTemporal : texture_2d<f32>;

                                                                            
                                                                             
const EDGE_FILL_FACTOR : f32 = 0.99;

                                                                         
                                                                               
                                                                              
                                                                     
const RASTER_CANDIDATE_DIRECTION_COUNT : u32 = 8u;
const RASTER_CANDIDATE_SHELL_COUNT : u32 = 4u;
const RASTER_CANDIDATE_COUNT : u32 =
  RASTER_CANDIDATE_DIRECTION_COUNT * RASTER_CANDIDATE_SHELL_COUNT;

fn rasterCandidateOffset(index : u32, supportPixels : f32) -> vec2<f32> {
  let directionIndex = index % RASTER_CANDIDATE_DIRECTION_COUNT;
  let shell = index / RASTER_CANDIDATE_DIRECTION_COUNT + 1u;
  let angle = f32(directionIndex) * 0.7853981633974483;
                                                                            
                                                                           
  let radius = max(1.0, supportPixels) * f32(shell) / f32(RASTER_CANDIDATE_SHELL_COUNT);
  return vec2<f32>(cos(angle), sin(angle)) * radius;
}

fn depthReject(center : f32, sample : f32) -> bool {
                                                                       
                                                                             
  return sample > center + max(0.01, center * 0.01);
}

fn pixelInBounds(pixel : vec2<i32>, dimensions : vec2<i32>) -> bool {
  return pixel.x >= 0 && pixel.y >= 0 && pixel.x < dimensions.x && pixel.y < dimensions.y;
}

fn symmetricOffset(index : u32, count : u32, motion : vec2<f32>) -> vec2<f32> {
  let denominator = max(f32(count), 1.0);
                                                                      
                                                                        
                                                                      
  return motion * (2.0 * (f32(index) + 0.5) / denominator - 1.0);
}

fn isFinite(value : f32) -> bool {
  return value == value && abs(value) < 3.402823e+38;
}

fn distinctDirection(a : vec2<f32>, b : vec2<f32>) -> bool {
  let aLength = length(a);
  let bLength = length(b);
  if (aLength <= 1e-5 || bLength <= 1e-5) { return false; }
  return abs(dot(a / aLength, b / bLength)) < 0.94;
}

fn sourceVelocitySegmentCovers(
  receiverPixel : vec2<i32>,
  sourcePixel : vec2<i32>,
  motionPixels : vec2<f32>,
  radius : f32,
) -> bool {
  let delta = vec2<f32>(receiverPixel - sourcePixel);
  let motionLength = length(motionPixels);
  if (motionLength <= 1e-5 || radius <= 1e-5) { return false; }
  let direction = motionPixels / motionLength;
  let along = dot(delta, direction);
  let perpendicular = abs(delta.x * direction.y - delta.y * direction.x);
  return abs(along) <= radius + 0.75 && perpendicular <= 0.75;
}

struct MotionBlurDirectionCandidates {
  primary : vec2<f32>,
  secondary : vec2<f32>,
  primaryLength : f32,
  secondaryLength : f32,
};

fn temporalAt(
  pixel : vec2<i32>,
  colorDimensions : vec2<i32>,
  temporalDimensions : vec2<i32>,
) -> MotionBlurTemporalSample {
  let colorUv = (vec2<f32>(pixel) + vec2<f32>(0.5)) / vec2<f32>(colorDimensions);
  let temporalPixel = vec2<i32>(floor(colorUv * vec2<f32>(temporalDimensions)));
  let samplePixel = clamp(
    temporalPixel,
    vec2<i32>(0),
    temporalDimensions - vec2<i32>(1),
  );
  let unpacked = unpackSceneTemporalV1(textureLoad(sceneTemporal, samplePixel, 0));
  return MotionBlurTemporalSample(
    unpacked.motionUv,
    unpacked.viewDepth,
    unpacked.reactive,
    unpacked.validDepth,
    unpacked.motionValid,
  );
}

fn selectNeighbourMotion(
  center : MotionBlurTemporalSample,
  pixel : vec2<i32>,
  colorDimensions : vec2<i32>,
  temporalDimensions : vec2<i32>,
  shutter : f32,
  exposureScale : f32,
  maxRadiusPixels : f32,
) -> MotionBlurDirectionCandidates {
  var selected = center.motionUv * vec2<f32>(colorDimensions) * exposureScale;
  var selectedLength = length(selected);
  var secondary = vec2<f32>(0.0);
  var secondaryLength = 0.0;
                                                                            
                                                                         
                                                         
  for (var index = 0u; index < RASTER_CANDIDATE_COUNT; index += 1u) {
    let offset = rasterCandidateOffset(index, maxRadiusPixels);
    let candidatePixel = pixel + vec2<i32>(round(offset));
    if (!pixelInBounds(candidatePixel, colorDimensions)) { continue; }
    let candidate = temporalAt(candidatePixel, colorDimensions, temporalDimensions);
    if (
      !candidate.validDepth ||
      !candidate.motionValid ||
      depthReject(center.viewDepth, candidate.viewDepth)
    ) { continue; }
    let candidateMotion = candidate.motionUv * vec2<f32>(colorDimensions) * exposureScale;
    let candidateLength = min(length(candidateMotion) * shutter * 0.5, maxRadiusPixels);
    if (
      !sourceVelocitySegmentCovers(
        pixel,
        candidatePixel,
        candidateMotion,
        candidateLength,
      )
    ) { continue; }
    let selectedRadius = min(selectedLength * shutter * 0.5, maxRadiusPixels);
    if (candidateLength > selectedRadius) {
      if (selectedLength > 1e-5 && distinctDirection(selected, candidateMotion)) {
        secondary = selected;
        secondaryLength = selectedLength;
      }
      selected = candidateMotion;
      selectedLength = length(candidateMotion);
    } else if (
      candidateLength > min(secondaryLength * shutter * 0.5, maxRadiusPixels) &&
      distinctDirection(selected, candidateMotion)
    ) {
      secondary = candidateMotion;
      secondaryLength = length(candidateMotion);
    }
  }
  return MotionBlurDirectionCandidates(selected, secondary, selectedLength, secondaryLength);
}

@vertex
fn vs_main(@builtin(vertex_index) vertexIndex : u32) -> FullscreenOutput {
  return fullscreen_triangle(vertexIndex);
}

@fragment
fn fs_main(in : FullscreenOutput) -> @location(0) vec4<f32> {
  let colorDimensions = vec2<i32>(textureDimensions(currentColor));
  let temporalDimensions = vec2<i32>(textureDimensions(sceneTemporal));
  let pixel = clamp(
    vec2<i32>(floor(in.uv * vec2<f32>(colorDimensions))),
    vec2<i32>(0),
    colorDimensions - vec2<i32>(1),
  );
  let packed = temporalAt(pixel, colorDimensions, temporalDimensions);
  let shutter = clamp(params.shutterAngle / 360.0, 0.0, 1.0);
  let invalidDepth = !packed.validDepth;
  let invalidMotion = !packed.motionValid;
  let invalidInterval =
    !isFinite(params.frameDeltaSeconds) ||
    params.frameDeltaSeconds <= 0.0 ||
    params.frameDeltaSeconds > 0.1 ||
    !isFinite(params.exposureScale) ||
    params.exposureScale <= 0.0 ||
    !isFinite(params.targetFps) ||
    params.targetFps < 0.0 ||
    params.targetFps > 240.0 ||
    params.targetFps != floor(params.targetFps);
  let reset = params.reset != 0u;
                                                                           
                                                                             
                                                                          
  if (
    invalidDepth ||
    invalidMotion ||
    reset ||
    invalidInterval ||
    params.sampleCount < 4u ||
    shutter <= 0.0 ||
    params.maxRadiusPixels <= 0.0
  ) {
    return textureLoad(currentColor, pixel, 0);
  }
  let candidates = selectNeighbourMotion(
    packed,
    pixel,
    colorDimensions,
    temporalDimensions,
    shutter,
    params.exposureScale,
    params.maxRadiusPixels,
  );
                                                                            
                                                                                   
  let radius = min(candidates.primaryLength * shutter * 0.5, params.maxRadiusPixels);
  let secondaryRadius = min(
    candidates.secondaryLength * shutter * 0.5,
    params.maxRadiusPixels,
  );
  let hasSecondary =
    secondaryRadius > 1e-5 && distinctDirection(candidates.primary, candidates.secondary);
  let motion = normalize(select(vec2<f32>(0.0), candidates.primary, radius > 1e-5));
  if (radius <= 1e-5 && !hasSecondary) {
    return textureLoad(currentColor, pixel, 0);
  }

                                                                             
                                                                       
                                                                          
  let centerColor = textureLoad(currentColor, pixel, 0);
  let centerMoving = packed.motionValid && length(packed.motionUv) > 1e-5;
  var accum = vec4<f32>(0.0);
  var weight = 0.0;
  let dimensions = vec2<f32>(colorDimensions);
  let count = min(params.sampleCount, 16u);
  let supportCount = max(count - 1u, 1u);
  let primaryCount = select(supportCount, max(supportCount / 2u, 1u), hasSecondary);
  let secondaryCount = max(supportCount - primaryCount, 1u);
  for (var index = 0u; index < 16u; index += 1u) {
    if (index >= supportCount) { break; }
    let secondDirection = hasSecondary && index >= primaryCount;
    let selectedCount = select(primaryCount, secondaryCount, secondDirection);
    let selectedIndex = select(index, index - primaryCount, secondDirection);
    let selectedMotion = select(
      motion,
      normalize(select(vec2<f32>(0.0), candidates.secondary, secondaryRadius > 1e-5)),
      secondDirection,
    );
    let selectedRadius = select(radius, secondaryRadius, secondDirection);
    let offset = symmetricOffset(selectedIndex, selectedCount, selectedMotion * selectedRadius) / dimensions;
    let sampleUv = in.uv + offset;
                                                                           
                                                                
    if (sampleUv.x < 0.0 || sampleUv.y < 0.0 || sampleUv.x >= 1.0 || sampleUv.y >= 1.0) {
      continue;
    }
    let samplePixel = vec2<i32>(floor(sampleUv * dimensions));
    if (!pixelInBounds(samplePixel, colorDimensions)) { continue; }
    let sampleTemporal = temporalAt(samplePixel, colorDimensions, temporalDimensions);
    if (
      sampleTemporal.validDepth &&
      sampleTemporal.motionValid &&
      !depthReject(packed.viewDepth, sampleTemporal.viewDepth) &&
      sourceVelocitySegmentCovers(
        pixel,
        samplePixel,
        sampleTemporal.motionUv * vec2<f32>(colorDimensions) * params.exposureScale,
        min(
          length(sampleTemporal.motionUv * vec2<f32>(colorDimensions) * params.exposureScale) *
            shutter * 0.5,
          params.maxRadiusPixels,
        ),
      )
    ) {
      let sampleColor = textureSampleLevel(currentColor, linearSampler, sampleUv, 0.0);
      accum += sampleColor;
      weight += 1.0;
    }
  }
  let uncovered = max(f32(supportCount) - weight, 0.0);
                                                                             
                                                                           
                                                     
  let acceptedColor = select(vec3<f32>(0.0), accum.rgb / max(weight, 1.0), weight > 0.0);
                                                                          
                                                                           
                                                                    
  let missingForeground = 1.0 - clamp(centerColor.a, 0.0, 1.0);
  let edgeCoverage = select(missingForeground, 1.0, centerMoving);
  let edgeFill = acceptedColor * edgeCoverage * EDGE_FILL_FACTOR;
  let movingFallback = select(centerColor.rgb, edgeFill, weight > 0.0);
  let uncoveredColor = select(vec3<f32>(0.0), movingFallback, centerMoving);
                                                                       
                                                                              
                                                     
  let acceptedAlpha = select(0.0, accum.a / max(weight, 1.0), weight > 0.0);
  let acceptedCoverage = weight + missingForeground * uncovered;
  let reconstructedAlpha = acceptedAlpha * acceptedCoverage / max(f32(count), 1.0);
  let outputAlpha = clamp(max(centerColor.a, reconstructedAlpha), 0.0, 1.0);
  let emptyReceiver =
    !centerMoving &&
    weight > 0.0 &&
    max(max(abs(centerColor.r), abs(centerColor.g)), abs(centerColor.b)) < 1e-4;
  let sourceScale = select(1.0, 1.0 - EDGE_FILL_FACTOR, emptyReceiver);
  let sourceContribution = accum.rgb * sourceScale;
  let trailScale = select(1.0, 1.0 - EDGE_FILL_FACTOR, emptyReceiver);
  let trailContribution = uncoveredColor * uncovered * trailScale;
  return vec4<f32>(
    (sourceContribution + centerColor.rgb + trailContribution) / max(f32(count), 1.0),
    outputAlpha,
  );
}
`,rs=`#define_import_path forgeax_scene_temporal

                                                                      
                                                                             
                                                                             
                                                                             

const SCENE_DATA_TEMPORAL_V1_CLEAR : vec4<f32> = vec4<f32>(0.0, 0.0, -1.0, 1.0);

struct SceneTemporalV1 {
  motionUv : vec2<f32>,
  viewDepth : f32,
  reactive : f32,
  validDepth : bool,
                                                                         
                                                                     
                                                                           
  motionValid : bool,
};

fn unpackSceneTemporalV1(packed : vec4<f32>) -> SceneTemporalV1 {
  let invalidDepth = packed.z < 0.0;
  let validDepth = !invalidDepth;
  let viewDepth = select(0.0, exp2(packed.z) - 1.0, validDepth);
  let motionUv = packed.xy;
  let motionInvalid = packed.w >= 2.0;
  let reactive = clamp(packed.w - select(0.0, 2.0, motionInvalid), 0.0, 1.0);
  return SceneTemporalV1(motionUv, viewDepth, reactive, validDepth, !motionInvalid);
}

fn sceneTemporalUv(clip : vec4<f32>) -> vec2<f32> {
  let safeW = select(1e-6, clip.w, abs(clip.w) >= 1e-6);
  let ndc = clip.xy / safeW;
  return vec2<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
}

                                                                  
                                                                                   
fn sceneTemporalRasterUv(uv: vec2f, raster: mat4x4<f32>, unjittered: mat4x4<f32>) -> vec2f {
  let basisW = vec3f(raster[0].w, raster[1].w, raster[2].w);
  let wSquared = dot(basisW, basisW);
  let uvScale = vec2f(0.5, -0.5);
  if (wSquared == 0.0) {
    return uv + (raster[3].xy - unjittered[3].xy) * uvScale;
  }
  let d0 = raster[0].xy - unjittered[0].xy;
  let d1 = raster[1].xy - unjittered[1].xy;
  let d2 = raster[2].xy - unjittered[2].xy;
  let offset = (d0 * basisW.x + d1 * basisW.y + d2 * basisW.z) / wSquared;
  return uv + offset * uvScale;
}

fn sceneTemporalDepthTexel(rasterUv: vec2f, size: vec2u) -> vec2i {
  return clamp(vec2i(rasterUv * vec2f(size)), vec2i(0), vec2i(size) - vec2i(1));
}

                                                                             
                                                                             
                                                                           
                                                                          
fn sceneViewZ(clip : vec4<f32>, temporalProjection : vec4<f32>) -> f32 {
  let ndcDepth = clip.z / max(abs(clip.w), 1e-30);
  let orthographicViewZ = -(temporalProjection.y -
    ndcDepth * (temporalProjection.y - temporalProjection.x));
  return select(
    -clip.w,
    orthographicViewZ,
    temporalProjection.z >= 0.5,
  );
}

                                                                           
                                                                           
                                                                      
                                                                       
                                                                     
fn sceneFragmentViewZ(position : vec4<f32>, temporalProjection : vec4<f32>) -> f32 {
  let orthographicViewZ = -(temporalProjection.y -
    position.z * (temporalProjection.y - temporalProjection.x));
  return select(
    -1.0 / position.w,
    orthographicViewZ,
    temporalProjection.z >= 0.5,
  );
}

fn sceneTemporalViewDepth(clip : vec4<f32>, temporalProjection : vec4<f32>) -> f32 {
  return log2(1.0 + max(-sceneViewZ(clip, temporalProjection), 0.0));
}

fn packSceneTemporalV1(
  currentClip : vec4<f32>,
  previousClip : vec4<f32>,
  temporalProjection : vec4<f32>,
  reactive : f32,
) -> vec4<f32> {
  return packSceneTemporalV1WithValidity(
    currentClip,
    previousClip,
    temporalProjection,
    reactive,
    true,
  );
}

fn packSceneTemporalV1WithValidity(
  currentClip : vec4<f32>,
  previousClip : vec4<f32>,
  temporalProjection : vec4<f32>,
  reactive : f32,
  motionValid : bool,
) -> vec4<f32> {
  return vec4<f32>(
    sceneTemporalUv(currentClip) - sceneTemporalUv(previousClip),
    sceneTemporalViewDepth(currentClip, temporalProjection),
    clamp(reactive, 0.0, 1.0) + select(0.0, 2.0, !motionValid),
  );
}

                                                                     
const SCENE_VELOCITY_BIAS = 32767.0 / 65535.0;
const SCENE_VELOCITY_SCALE = 0.2495;
const SCENE_VELOCITY_INVALID_MOTION = 0xffffffffu;
@id(64009) override sceneVelocityWithDepthOutput : bool = false;

fn encodeSceneVelocity(motionUv: vec2<f32>) -> u32 {
  let ndc = motionUv * vec2<f32>(2.0, -2.0);
  let curved = sign(ndc) * sqrt(abs(ndc) * 2.0);
  let encoded = clamp(curved * SCENE_VELOCITY_SCALE + SCENE_VELOCITY_BIAS, vec2<f32>(0.0), vec2<f32>(1.0));
                                                                                      
  return clamp(pack2x16unorm(encoded), 1u, SCENE_VELOCITY_INVALID_MOTION - 1u);
}

fn decodeSceneVelocity(word: u32) -> vec2<f32> {
  let curved = (unpack2x16unorm(word) - SCENE_VELOCITY_BIAS) / SCENE_VELOCITY_SCALE;
  return curved * abs(curved) * vec2<f32>(0.25, -0.25);
}

                                                                       
                                                                           
const SCENE_VELOCITY_INVALID_DEPTH = 0xffffffffu;
const SCENE_VELOCITY_RESPONSIVE_BIT = 0x80000000u;

fn sceneVelocityPreviousDepth(word: u32) -> f32 {
  return bitcast<f32>((word & ~SCENE_VELOCITY_RESPONSIVE_BIT) - 1u);
}

fn sceneVelocityReactive(word: u32) -> f32 {
  return select(0.0, 1.0, word != SCENE_VELOCITY_INVALID_DEPTH && (word & SCENE_VELOCITY_RESPONSIVE_BIT) != 0u);
}

fn encodeSceneVelocityWithDepth(temporal: vec4<f32>, previousClip: vec4<f32>) -> vec2<u32> {
  let xy = encodeSceneVelocity(temporal.xy);
  let depth = previousClip.z / previousClip.w;
  let valid = temporal.w < 2.0 && previousClip.w > 0.0 && previousClip.w < 1e30 && depth >= 0.0 && depth <= 1.0;
  let responsive = select(0u, SCENE_VELOCITY_RESPONSIVE_BIT, temporal.w > 0.0);
  let word = select(SCENE_VELOCITY_INVALID_DEPTH, (bitcast<u32>(max(depth, 0.0)) + 1u) | responsive, valid);
  return vec2<u32>(xy, word);
}

fn encodeSceneVelocityRaster(temporal: vec4<f32>, previousClip: vec4<f32>) -> vec2<u32> {
  let packed = encodeSceneVelocityWithDepth(temporal, previousClip);
                                                                             
  let invalidBasicMotion = !sceneVelocityWithDepthOutput && temporal.w >= 2.0;
  return vec2<u32>(select(packed.x, SCENE_VELOCITY_INVALID_MOTION, invalidBasicMotion), packed.y);
}
`,is=`                                                                            
                                                                     
fn sceneTemporalFromVelocity(
  pixel : vec2<i32>,
  depth : texture_depth_2d,
  velocity : texture_2d<u32>,
  view : View,
) -> vec4<f32> {
  let deviceZ = textureLoad(depth, pixel, 0);
  if (deviceZ <= 0.0) { return SCENE_DATA_TEMPORAL_V1_CLEAR; }
  let uv = (vec2<f32>(pixel) + 0.5) / vec2<f32>(textureDimensions(depth));
  let ndc = vec4<f32>(uv * vec2<f32>(2.0, -2.0) + vec2<f32>(-1.0, 1.0), deviceZ, 1.0);
  let homogeneous = view.inverseViewProj * ndc;
  let world = homogeneous / homogeneous.w;
  let current = view.temporalCurrentViewProj * world;
  let packed = textureLoad(velocity, pixel, 0).xy;
  if (packed.x != 0u) {
    let invalid = packed.x == SCENE_VELOCITY_INVALID_MOTION;
    return vec4<f32>(
      select(decodeSceneVelocity(packed.x), vec2<f32>(0.0), invalid),
      sceneTemporalViewDepth(current, view.temporalProjection),
      select(sceneVelocityReactive(packed.y), 2.0, invalid),
    );
  }
  return packSceneTemporalV1WithValidity(
    current,
    view.temporalPreviousViewProj * world,
    view.temporalProjection,
    0.0,
    true,
  );
}


                                                                            
fn loadSceneDepth(deviceZ : f32, view : View) -> f32 {
  let world = view.inverseViewProj * vec4<f32>(0.0, 0.0, deviceZ, 1.0);
  let current = view.temporalCurrentViewProj * (world / world.w);
  return sceneTemporalViewDepth(current, view.temporalProjection);
}


struct SceneVelocitySample {
  packed : vec4<f32>,
  depthEdge : bool,
};

fn closestSceneVelocity(
  center : vec2<i32>,
  radius : i32,
  sceneDepth : texture_depth_2d,
  velocity : texture_2d<u32>,
  view : View,
) -> SceneVelocitySample {
  let size = vec2<i32>(textureDimensions(sceneDepth));
  var nearest = clamp(center, vec2<i32>(0), size - vec2<i32>(1));
  var nearestZ = textureLoad(sceneDepth, nearest, 0);
  var farthestZ = nearestZ;
  for (var y = -radius; y <= radius; y++) {
    for (var x = -radius; x <= radius; x++) {
      let p = clamp(center + vec2<i32>(x, y), vec2<i32>(0), size - vec2<i32>(1));
      let deviceZ = textureLoad(sceneDepth, p, 0);
      farthestZ = min(farthestZ, deviceZ);
      if (deviceZ > nearestZ) { nearest = p; nearestZ = deviceZ; }
    }
  }
                                                                      
                                                                               
  let packed = sceneTemporalFromVelocity(nearest, sceneDepth, velocity, view);
  var depthEdge = false;
  if (nearestZ > 0.0) {
    depthEdge = farthestZ <= 0.0 ||
      loadSceneDepth(farthestZ, view) - packed.z > 0.0025 + packed.z * 0.01;
  }
  return SceneVelocitySample(packed, depthEdge);
}
`,as=`#define_import_path forgeax_view::taa_resolve

                                                                                
                                                             
struct FullscreenOutput {
  @builtin(position) position : vec4<f32>,
  @location(0) uv : vec2<f32>,
};

fn fullscreen_triangle(vertex_index : u32) -> FullscreenOutput {
  var x : f32 = -1.0;
  var y : f32 = -1.0;
  if (vertex_index == 1u) {
    x = 3.0;
  }
  if (vertex_index == 2u) {
    y = 3.0;
  }
  let u : f32 = (x + 1.0) * 0.5;
  let v : f32 = 1.0 - (y + 1.0) * 0.5;
  var out : FullscreenOutput;
  out.position = vec4<f32>(x, y, 0.0, 1.0);
  out.uv = vec2<f32>(u, v);
  return out;
}

struct TaaResolveParams {
  currentJitterUv : vec2<f32>,
  historyValid : u32,
  temporalFrameIndex : u32,
  hasSecondaryReactivity : u32,
  hasOutputTemporal : u32,
  hasSecondaryRows : u32,
                                                                                 
  flickerEnabled : u32,
                                                                            
  flickerInvThreshold : f32,
                                                                          
  flickerInvMaxParallax : f32,
                                                          
  _pad1 : u32,
};

struct TaaResolveOutput {
  @location(0) color : vec4<f32>,
  @location(1) temporal : vec4<f32>,
  @location(2) stability : f32,
                                                                                 
  @location(3) flicker : vec4<f32>,
};

@group(1) @binding(0) var currentColor : texture_2d<f32>;
@group(1) @binding(1) var currentSampler : sampler;
@group(1) @binding(2) var historyColor : texture_2d<f32>;
@group(1) @binding(3) var historySampler : sampler;
@group(1) @binding(4) var historyTemporal : texture_2d<f32>;
@group(1) @binding(5) var temporalSampler : sampler;
@group(1) @binding(6) var currentTemporal : texture_2d<f32>;
@group(1) @binding(7) var currentTemporalSampler : sampler;
@group(1) @binding(8) var<uniform> params : TaaResolveParams;
@group(1) @binding(9) var historyStability : texture_2d<f32>;
@group(1) @binding(10) var secondaryReactivity : texture_2d<f32>;
@group(1) @binding(11) var currentOutputTemporal : texture_2d<f32>;
@group(1) @binding(12) var secondaryReactivitySource : texture_2d<f32>;
@group(1) @binding(13) var historyFlicker : texture_2d<f32>;

fn secondaryReactivityTap(pixel : vec2<i32>) -> f32 {
  let value = textureLoad(secondaryReactivity, pixel, 0).r;
  if (value != value || abs(value) > 3.402823e+38) { return 1.0; }
  return clamp(value, 0.0, 1.0);
}

                                                                           
                                                                            
                                                                            
                                                                               
                                                          
@fragment
fn fs_secondary_reactivity_rows(in : FullscreenOutput) -> @location(0) vec4<f32> {
  let size = vec2<i32>(textureDimensions(secondaryReactivity));
  let center = clamp(vec2<i32>(in.uv * vec2<f32>(size)), vec2<i32>(0), size - vec2<i32>(1));
  var reactive = 0.0;
  for (var x = -3; x <= 3; x++) {
    let pixel = clamp(center + vec2<i32>(x, 0), vec2<i32>(0), size - vec2<i32>(1));
    reactive = max(reactive, secondaryReactivityTap(pixel));
  }
  return vec4<f32>(reactive, 0.0, 0.0, 1.0);
}

fn sampleSecondaryReactivity(uv : vec2<f32>) -> f32 {
  if (params.hasSecondaryReactivity == 0u) { return 0.0; }
  let size = vec2<i32>(textureDimensions(secondaryReactivity));
  let center = vec2<i32>(uv * vec2<f32>(size));
  var reactive = 0.0;
  let sourceSize = vec2<i32>(textureDimensions(secondaryReactivitySource));
  if (params.hasSecondaryRows != 0u && all(size == sourceSize)) {
                                                                            
                                                                     
    for (var y = -3; y <= 3; y++) {
      let pixel = clamp(center + vec2<i32>(0, y), vec2<i32>(0), size - vec2<i32>(1));
      reactive = max(reactive, textureLoad(secondaryReactivity, pixel, 0).r);
    }
  } else {
                                                                        
                                                                            
    let sourceCenter = vec2<i32>(uv * vec2<f32>(sourceSize));
    for (var y = -3; y <= 3; y++) {
      for (var x = -3; x <= 3; x++) {
        let pixel = clamp(sourceCenter + vec2<i32>(x, y), vec2<i32>(0), sourceSize - vec2<i32>(1));
        let value = textureLoad(secondaryReactivitySource, pixel, 0).r;
        let finiteValue = select(1.0, clamp(value, 0.0, 1.0), value == value && abs(value) <= 3.402823e+38);
        reactive = max(reactive, finiteValue);
      }
    }
  }
  return reactive;
}

                                                                            
                                                                 
                                                                               
                                                               
const TAA_STABILITY_FRAMES : f32 = 8.0;
const TAA_HISTORY_SETTLE_FRAMES : f32 = 128.0;

fn taaStableAge(previous : f32, accepted : bool, temporal : vec4<f32>, priorMotion : vec2<f32>) -> f32 {
  let stationary = max(length(temporal.xy), length(priorMotion)) < 1e-5;
  let count = min(floor(clamp(previous, 0.0, 1.0) * 255.0 + 0.5), TAA_HISTORY_SETTLE_FRAMES);
  return select(0.0, min(count + 1.0, TAA_HISTORY_SETTLE_FRAMES), accepted && temporal.w == 0.0 && stationary);
}

fn rgbToYCoCg(rgb : vec3<f32>) -> vec3<f32> {
  return vec3<f32>(
    dot(rgb, vec3<f32>(0.25, 0.5, 0.25)),
    dot(rgb, vec3<f32>(0.5, 0.0, -0.5)),
    dot(rgb, vec3<f32>(-0.25, 0.5, -0.25)),
  );
}

fn yCoCgToRgb(value : vec3<f32>) -> vec3<f32> {
  return vec3<f32>(value.x + value.y - value.z, value.x + value.z, value.x - value.y - value.z);
}

fn luminance(rgb : vec3<f32>) -> f32 {
  return dot(rgb, vec3<f32>(0.2126, 0.7152, 0.0722));
}

fn taaAccumulationWeight(frameIndex : u32, steadyWeight : f32) -> f32 {
  let samples = f32(frameIndex);
  return min(steadyWeight, samples / (samples + 1.0));
}

                                                                        
                                                                    
                                                                     
                                                                        
                                                                       
                                                                               
                                                                            
fn taaMotionCurrentWeight(velocityUv: vec2<f32>, inputSize: vec2<f32>, upscale: bool) -> f32 {
  let velocityPixels = velocityUv * inputSize;
  let motion = clamp(length(velocityPixels) / 128.0, 0.0, 1.0);
  let phase = abs(fract(velocityPixels));
  let phaseWeight = max(phase, vec2<f32>(1.0) - phase);
  let subpixel = (1.0 - phaseWeight.x * phaseWeight.y) / 0.75;
  return clamp(select(0.05 + 0.25 * subpixel, 0.025, upscale) + motion, 0.0, 1.0);
}

fn blendTaaHistory(current : vec3<f32>, history : vec3<f32>, historyWeight : f32) -> vec3<f32> {
  let currentWeight = (1.0 - historyWeight) / (1.0 + max(0.0, luminance(current)));
  let previousWeight = historyWeight / (1.0 + max(0.0, luminance(history)));
  return (current * currentWeight + history * previousWeight) / max(currentWeight + previousWeight, 0.00001);
}

                                                                          
                                                                           
                                                                             
                                                                               
                                                                          
fn taaRoundingNoise(pixel : vec2<u32>, frame : u32) -> f32 {
  var bits = pixel.x * 0x9e3779b9u + pixel.y * 0x85ebca6bu + frame * 0xc2b2ae35u;
  bits = (bits ^ (bits >> 16u)) * 0x7feb352du;
  bits = (bits ^ (bits >> 15u)) * 0x846ca68bu;
  bits = bits ^ (bits >> 16u);
  return f32(bits >> 8u) / 16777216.0;
}

fn roundTaaHistory(color : vec3<f32>, noise : f32) -> vec3<f32> {
  let magnitude = min(abs(color), vec3<f32>(65504.0));
  let exponent = (bitcast<vec3<u32>>(magnitude) >> vec3<u32>(23u)) & vec3<u32>(255u);
                                                                     
  let step = bitcast<vec3<f32>>((max(exponent, vec3<u32>(113u)) - vec3<u32>(10u)) << vec3<u32>(23u));
  let scaled = magnitude / step;
  let integral = floor(scaled);
  let rounded = (integral + select(vec3<f32>(0.0), vec3<f32>(1.0), vec3<f32>(noise) < scaled - integral)) * step;
  return select(rounded, -rounded, color < vec3<f32>(0.0));
}

struct TaaCurrentTemporal {
  temporal : vec4<f32>,
  depthEdge : bool,
};

fn loadCurrentTemporal(pixel : vec2<i32>) -> vec4<f32> {
                                                                               
  return textureLoad(currentOutputTemporal, pixel, 0);
}

fn closestCurrentTemporal(pixel : vec2<i32>, dimensions : vec2<i32>) -> TaaCurrentTemporal {
  let clamped = clamp(pixel, vec2<i32>(0), dimensions - vec2<i32>(1));
  var closest = loadCurrentTemporal(clamped);
  var farthestDepth = closest.z;
  var hasBackground = closest.z < 0.0;
                                                                       
                                                                          
  let ratio = vec2<f32>(dimensions) / vec2<f32>(textureDimensions(currentColor));
  let radius = select(1, min(3, i32(ceil(max(ratio.x, ratio.y)))), params.hasOutputTemporal != 0u);
                                                                         
                                                                        
                                                                          
                                                           
  for (var y = -radius; y <= radius; y++) {
    for (var x = -radius; x <= radius; x++) {
      let samplePixel = clamp(pixel + vec2<i32>(x, y), vec2<i32>(0), dimensions - vec2<i32>(1));
      let candidate = loadCurrentTemporal(samplePixel);
      hasBackground = hasBackground || candidate.z < 0.0;
      farthestDepth = max(farthestDepth, candidate.z);
      if (candidate.z >= 0.0 && (closest.z < 0.0 || candidate.z < closest.z)) {
        closest = candidate;
      }
    }
  }
                                                                          
                                                                               
  return TaaCurrentTemporal(closest, closest.z >= 0.0 &&
    (hasBackground || farthestDepth - closest.z > 0.0025 + closest.z * 0.01));
}

struct TaaBounds {
  minimum : vec3<f32>,
  maximum : vec3<f32>,
};

fn taaBoundsSample(pixel : vec2<i32>, dimensions : vec2<i32>) -> vec3<f32> {
  return rgbToYCoCg(textureLoad(currentColor, clamp(pixel, vec2<i32>(0), dimensions - vec2<i32>(1)), 0).rgb);
}

fn taaBoundsRow(pixel : vec2<i32>, dimensions : vec2<i32>, wide : bool) -> TaaBounds {
  let a = taaBoundsSample(pixel + vec2<i32>(-1, 0), dimensions);
  let b = taaBoundsSample(pixel, dimensions);
  let c = taaBoundsSample(pixel + vec2<i32>(1, 0), dimensions);
  var bounds = TaaBounds(min(min(a, b), c), max(max(a, b), c));
  if (wide) {
    let left = taaBoundsSample(pixel + vec2<i32>(-2, 0), dimensions);
    let right = taaBoundsSample(pixel + vec2<i32>(2, 0), dimensions);
    bounds.minimum = min(bounds.minimum, min(left, right));
    bounds.maximum = max(bounds.maximum, max(left, right));
  }
  return bounds;
}

fn taaNeighborhood(uv : vec2<f32>, current : vec3<f32>, settled : bool) -> TaaBounds {
  let dimensions = vec2<i32>(textureDimensions(currentColor));
  let pixel = vec2<i32>(uv * vec2<f32>(dimensions));
  let center = rgbToYCoCg(current);
  let top = taaBoundsRow(pixel + vec2<i32>(0, -1), dimensions, settled);
  let bottom = taaBoundsRow(pixel + vec2<i32>(0, 1), dimensions, settled);
  var bounds = TaaBounds(
    min(min(top.minimum, bottom.minimum), center),
    max(max(top.maximum, bottom.maximum), center),
  );
                                                                           
                                                                             
                                                         
  if (settled) {
    let first = taaBoundsRow(pixel + vec2<i32>(0, -2), dimensions, true);
    let last = taaBoundsRow(pixel + vec2<i32>(0, 2), dimensions, true);
    let middle = taaBoundsRow(pixel, dimensions, true);
    bounds.minimum = min(bounds.minimum, min(min(first.minimum, last.minimum), middle.minimum));
    bounds.maximum = max(bounds.maximum, max(max(first.maximum, last.maximum), middle.maximum));
  } else {
    let left = taaBoundsSample(pixel + vec2<i32>(-1, 0), dimensions);
    let right = taaBoundsSample(pixel + vec2<i32>(1, 0), dimensions);
    bounds.minimum = min(bounds.minimum, min(left, right));
    bounds.maximum = max(bounds.maximum, max(left, right));
  }
  return bounds;
}

                                                                              
                                                                
                                                                  
                                                                 
                                                                        
                                                                                    
                                                                              
                                                                             
                                                                          
                                                     
const FLICKER_MIN_BLEND : f32 = 0.05;
const FLICKER_ENCODING_ERROR : f32 = 0.007874016;           
const FLICKER_MAX_COUNT : f32 = 20.0;
const FLICKER_QUANT_ERROR : f32 = 0.00048828125;                                  
const FLICKER_FILTER_WEIGHT : f32 = 0.25;                                
const FLICKER_LUMA_TO_CHANNEL : f32 = 3.0;                       
const FLICKER_PERCEPTION_ADD : f32 = 0.17;                     

fn flickerChannelToSmcs(linear : f32) -> f32 {
  let g = max(linear, 0.0) / (max(linear, 0.0) + FLICKER_PERCEPTION_ADD);
  return g * g;
}

fn flickerSmcsToLinear(smcs : f32) -> f32 {
  let g = clamp(sqrt(max(smcs, 0.0)), 0.0, 0.995);
  return FLICKER_PERCEPTION_ADD * g / (1.0 - g);
}

                                       
fn flickerSmcsLuma(rgb : vec3<f32>) -> f32 {
  let linear = max(rgb, vec3<f32>(0.0));
  let g = linear / (linear + vec3<f32>(FLICKER_PERCEPTION_ADD));
  let s = g * g;
  return (s.x + s.y + s.z) / 3.0;
}

                                                                          
fn taaFlickerReset(current : vec3<f32>) -> vec4<f32> {
  return vec4<f32>(sqrt(flickerSmcsLuma(current)), 127.0 / 255.0, 0.0, 0.0);
}

struct TaaFlicker {
  history : vec4<f32>,
  error : f32,
};

fn taaFlickerAnalysis(
  sourcePixel : vec2<i32>,
  dimensions : vec2<i32>,
  current : vec3<f32>,
  previous : vec4<f32>,
  isStatic : f32,
) -> TaaFlicker {
  let inputLuma = flickerSmcsLuma(current);
  var lumaMin = inputLuma;
  var lumaMax = inputLuma;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let tap = clamp(sourcePixel + vec2<i32>(x, y), vec2<i32>(0), dimensions - vec2<i32>(1));
      let luma = flickerSmcsLuma(textureLoad(currentColor, tap, 0).rgb);
      lumaMin = min(lumaMin, luma);
      lumaMax = max(lumaMax, luma);
    }
  }
                                                                              
                                                                             
  let prevLuma = previous.r * previous.r;
  let prevGradient = previous.g * (255.0 / 127.0) - 1.0;
  let prevVariation = previous.b * (1.0 - FLICKER_MIN_BLEND) * isStatic;
  let prevCount = previous.a * FLICKER_MAX_COUNT * (1.0 - FLICKER_MIN_BLEND) * isStatic;

                                                                               
                                                                           
  let boxSize = lumaMax - lumaMin;
  let clampError = max(FLICKER_QUANT_ERROR, boxSize * FLICKER_FILTER_WEIGHT * 0.25) + FLICKER_QUANT_ERROR;
  let clampedPrev = clamp(prevLuma, lumaMin - clampError, lumaMax + clampError);
  let weightedBox = boxSize * FLICKER_FILTER_WEIGHT + FLICKER_QUANT_ERROR * 2.0 * FLICKER_FILTER_WEIGHT;
  let delta = max(abs(inputLuma - prevLuma), weightedBox);
  let rejection = saturate(1.0 - abs(clampedPrev - prevLuma) / delta);
  let finalPrev = mix(clamp(prevLuma, lumaMin, lumaMax), prevLuma, rejection);
  let finalBlend = max(1.0 - rejection, FLICKER_MIN_BLEND);
  let finalHistory = inputLuma * finalBlend - finalPrev * (finalBlend - 1.0);
  let ghostingHistory = inputLuma * FLICKER_MIN_BLEND - prevLuma * (FLICKER_MIN_BLEND - 1.0);
  let gradient = finalHistory - ghostingHistory;

                                                                                
  let sameSign = gradient * prevGradient > 0.0;
  let withinError = abs(gradient) < FLICKER_ENCODING_ERROR || abs(prevGradient) < FLICKER_ENCODING_ERROR;
  let isFlicker = select(1.0, 0.0, sameSign || withinError);
  let variation = min(abs(prevGradient), abs(gradient)) * isFlicker;
  let newGradient = prevGradient * (FLICKER_MIN_BLEND - 1.0) * (isFlicker - 1.0) + gradient;
  var totalVariation = prevVariation + variation;
  let count = prevCount + isFlicker;
                                                                       
  let quantizedCount = floor(count * (255.0 / FLICKER_MAX_COUNT)) * (FLICKER_MAX_COUNT / 255.0);
  totalVariation = totalVariation * quantizedCount / max(count, 1e-6);

  let countFadeIn = saturate(count * params.flickerInvThreshold - 0.5);
  let error = (abs(totalVariation / max(count, 1e-6)) + count * FLICKER_ENCODING_ERROR) * countFadeIn;
  return TaaFlicker(
    vec4<f32>(
      sqrt(max(finalHistory, 0.0)),
      saturate(newGradient * (127.0 / 255.0) + 127.0 / 255.0),
      saturate(totalVariation),
      quantizedCount / FLICKER_MAX_COUNT,
    ),
                                                                           
    saturate(error * isStatic),
  );
}

                                                                         
                                                                          
                                          
fn taaStabilizeBounds(bounds : TaaBounds, error : f32) -> TaaBounds {
  if (error <= 0.0) { return bounds; }
  let size = FLICKER_LUMA_TO_CHANNEL * error;
  let boxMin = flickerChannelToSmcs(bounds.minimum.x);
  let boxMax = flickerChannelToSmcs(bounds.maximum.x);
  var stable = bounds;
  let stableMin = min(boxMin, boxMax - size);
  let stableMax = max(boxMax, boxMin + size);
  if (stableMin < boxMin) { stable.minimum.x = flickerSmcsToLinear(stableMin); }
  if (stableMax > boxMax) { stable.maximum.x = flickerSmcsToLinear(stableMax); }
  return stable;
}

                                                                         
                                                                            
                                                                 
fn taaFlickerIsStatic(velocityPixels : f32, reactive : f32) -> f32 {
  var moving = max(
    saturate(velocityPixels * 0.5 - 1.0),
    saturate(velocityPixels * params.flickerInvMaxParallax - 0.5),
  );
  if (reactive > 0.0) { moving = 1.0; }
  return 1.0 - moving;
}

fn clipTaaHistory(neighbors : TaaBounds, history : vec3<f32>) -> vec3<f32> {
  let clipMin = neighbors.minimum;
  let clipMax = neighbors.maximum;
  return yCoCgToRgb(clamp(rgbToYCoCg(history), clipMin, clipMax));
}

struct TaaClipDecision {
  history : vec3<f32>,
  state : f32,
};

fn resolveTaaClipping(clipped : vec3<f32>, history : vec3<f32>, previous : f32, age : f32) -> TaaClipDecision {
                                                                           
                                                                           
                                                                             
                                                                          
                                                                           
                                                                         
  if (age < TAA_HISTORY_SETTLE_FRAMES) {
                                                                           
                                                                             
                                                                            
    return TaaClipDecision(mix(clipped, history, smoothstep(TAA_STABILITY_FRAMES, 64.0, age)), age / 255.0);
  }
  let delta = clipped - history;
  let magnitude = abs(delta);
  var axis = 0u;
  if (magnitude.y > magnitude.x) { axis = 1u; }
  if (magnitude.z > magnitude[axis]) { axis = 2u; }
  let scale = max(1.0, max(abs(history.x), max(abs(history.y), abs(history.z))));
  if (magnitude[axis] <= scale * 0.00001) {
    return TaaClipDecision(history, TAA_HISTORY_SETTLE_FRAMES / 255.0);
  }
  let direction = axis * 2u + select(0u, 1u, delta[axis] > 0.0);
  let code = u32(floor(clamp(previous, 0.0, 1.0) * 255.0 + 0.5));
  var streak = 1u;
  if (code >= 129u && code <= 170u) {
    let prior = code - 129u;
    if (prior / 7u == direction) { streak = prior % 7u + 2u; }
  }
  if (streak >= 8u) { return TaaClipDecision(clipped, TAA_HISTORY_SETTLE_FRAMES / 255.0); }
  return TaaClipDecision(history, f32(129u + direction * 7u + streak - 1u) / 255.0);
}

@vertex
fn vs_main(@builtin(vertex_index) vertexIndex : u32) -> FullscreenOutput {
  return fullscreen_triangle(vertexIndex);
}

                                                                               
                                                                                
                                                                
fn sampleTaaHistory(uv : vec2<f32>) -> vec4<f32> {
  let size = vec2<f32>(textureDimensions(historyColor));
  let position = uv * size - 0.5;
  let base = floor(position);
  let f = position - base;
  let f2 = f * f;
  let f3 = f2 * f;
  let w0 = -0.5 * f + f2 - 0.5 * f3;
  let w1 = vec2<f32>(1.0) - 2.5 * f2 + 1.5 * f3;
  let w2 = 0.5 * f + 2.0 * f2 - 1.5 * f3;
  let w3 = -0.5 * f2 + 0.5 * f3;
  let middle = w1 + w2;
  let positions = array<vec2<f32>, 3>(
    (base - 0.5) / size,
    (base + 0.5 + w2 / middle) / size,
    (base + 2.5) / size,
  );
  let weights = array<vec2<f32>, 3>(w0, middle, w3);
  var color = vec4<f32>(0.0);
  for (var y = 0u; y < 3u; y++) {
    for (var x = 0u; x < 3u; x++) {
      color += textureSampleLevel(historyColor, historySampler,
        vec2<f32>(positions[x].x, positions[y].y), 0.0) * weights[x].x * weights[y].y;
    }
  }
  return max(color, vec4<f32>(0.0));
}

fn fs_taa_resolve(in : FullscreenOutput) -> TaaResolveOutput {
  let dimensions = vec2<i32>(textureDimensions(currentColor, 0));
  let currentUv = in.uv + params.currentJitterUv;
                                                                           
                                                                             
                                                      
  let sourcePixel = clamp(vec2<i32>(currentUv * vec2<f32>(dimensions)), vec2<i32>(0), dimensions - vec2<i32>(1));
  let current = textureLoad(currentColor, sourcePixel, 0);
                                                                        
                                                                           
                                                                             
  let temporalDimensions = vec2<i32>(textureDimensions(currentOutputTemporal));
  let pixel = vec2<i32>(currentUv * vec2<f32>(temporalDimensions));
  let currentSample = closestCurrentTemporal(pixel, temporalDimensions);
  let sceneTemporal = currentSample.temporal;
  let temporal = vec4<f32>(sceneTemporal.xyz,
    max(sceneTemporal.w, sampleSecondaryReactivity(currentUv)));
  let historyUv = in.uv - temporal.xy;
  let historyInBounds = all(historyUv >= vec2<f32>(0.0)) && all(historyUv <= vec2<f32>(1.0));
  let previousTemporal = textureSampleLevel(historyTemporal, temporalSampler, historyUv, 0.0);
  let depthDelta = abs(previousTemporal.z - temporal.z);
  let depthThreshold = 0.0025 + temporal.z * 0.01;
  let rejected =
    params.historyValid == 0u ||
    !historyInBounds ||
    temporal.z < 0.0 ||
    ((previousTemporal.z < 0.0 || depthDelta > depthThreshold) && !currentSample.depthEdge);
                                                                        
                                                                               
  if (rejected) {
    return TaaResolveOutput(
      vec4<f32>(roundTaaHistory(current.rgb, taaRoundingNoise(vec2<u32>(in.position.xy), params.temporalFrameIndex)), current.a),
      temporal,
      0.0,
      taaFlickerReset(current.rgb),
    );
  }
  let history = sampleTaaHistory(historyUv);
  let historyDimensions = vec2<i32>(textureDimensions(historyStability));
  let historyPixel = clamp(vec2<i32>(historyUv * vec2<f32>(historyDimensions)), vec2<i32>(0), historyDimensions - vec2<i32>(1));
  let priorStability = textureLoad(historyStability, historyPixel, 0).r;
  let stableAge = taaStableAge(priorStability, !rejected, temporal, previousTemporal.xy);
  var flickerHistory = taaFlickerReset(current.rgb);
  var flickerError = 0.0;
  if (params.flickerEnabled != 0u) {
    let isStatic = taaFlickerIsStatic(length(temporal.xy * vec2<f32>(dimensions)), temporal.w);
    let analysis = taaFlickerAnalysis(
      sourcePixel, dimensions, current.rgb,
      textureLoad(historyFlicker, historyPixel, 0), isStatic);
    flickerHistory = analysis.history;
    flickerError = analysis.error;
  }
  let bounds = taaStabilizeBounds(
    taaNeighborhood(currentUv, current.rgb, stableAge >= TAA_STABILITY_FRAMES), flickerError);
  let clipped = clipTaaHistory(bounds, history.rgb);
  let clipping = resolveTaaClipping(clipped, history.rgb, priorStability, stableAge);
  let clippedHistoryRgb = clipping.history;
  let reactiveFactor = 1.0 - clamp(temporal.w, 0.0, 1.0);
  let upscale = params.hasOutputTemporal != 0u;
  let movingWeight = 1.0 - taaMotionCurrentWeight(temporal.xy, vec2<f32>(dimensions), upscale);
                                                                          
                                                                           
                                                                             
  let steadyWeight = mix(select(0.95, 0.975, upscale), 0.99, smoothstep(64.0, TAA_HISTORY_SETTLE_FRAMES, stableAge));
  var progressiveWeight = taaAccumulationWeight(params.temporalFrameIndex, steadyWeight);
  if (length(temporal.xy) < 1e-5 && temporal.w == 0.0 && stableAge < TAA_STABILITY_FRAMES) {
                                                                           
                                                                           
                                                              
                                                                             
    progressiveWeight = min(progressiveWeight, taaAccumulationWeight(u32(max(stableAge, 1.0)), steadyWeight));
  }
                                                                          
                                                                           
                                                                        
  let motionWeight = select(1.0, movingWeight, length(temporal.xy) > 1e-7);
  let historyWeight = min(progressiveWeight, motionWeight) * reactiveFactor;
  let resolved = select(blendTaaHistory(current.rgb, clippedHistoryRgb, historyWeight), current.rgb, rejected);
  return TaaResolveOutput(
    vec4<f32>(roundTaaHistory(resolved, taaRoundingNoise(vec2<u32>(in.position.xy), params.temporalFrameIndex)), current.a),
    temporal,
    clipping.state,
    flickerHistory,
  );
}

@fragment
fn fs_main(in : FullscreenOutput) -> TaaResolveOutput {
  return fs_taa_resolve(in);
}
`,os=`64009`,ss=ts.match(/struct AtmosphereMedium\s*\{[\s\S]*?\n\};\s*struct View\s*\{[\s\S]*?\n\};/)?.[0];if(ss===void 0)throw Error(`Missing scene velocity View declarations`);var cs=[ss,rs.replace(/^#define_import_path.*$/gm,``),is].join(`
`),ls=[cs,`@group(1) @binding(14) var velocityDepth : texture_depth_2d;`,`@group(1) @binding(15) var<uniform> velocityView : View;`,as.replace(/^#define_import_path.*$/gm,``).replace(`var currentTemporal : texture_2d<f32>;`,`var currentTemporal : texture_2d<u32>;`).replace(`fn closestCurrentTemporal(pixel : vec2<i32>, dimensions : vec2<i32>) -> TaaCurrentTemporal {`,`fn closestCurrentTemporal(pixel : vec2<i32>, dimensions : vec2<i32>) -> TaaCurrentTemporal {
        if (params.hasOutputTemporal == 0u) {
          let closest = closestSceneVelocity(pixel, 1, velocityDepth, currentTemporal, velocityView);
          return TaaCurrentTemporal(closest.packed, closest.depthEdge);
        }`).replace(`vec2<i32>(textureDimensions(currentOutputTemporal))`,`vec2<i32>(select(textureDimensions(velocityDepth), textureDimensions(currentOutputTemporal), params.hasOutputTemporal != 0u))`)].join(`
`),us=[cs,`struct FullscreenOutput { @builtin(position) position : vec4<f32>, @location(0) uv : vec2<f32> };`,`fn fullscreen_triangle(index : u32) -> FullscreenOutput { let uv = vec2<f32>(f32(index & 1u) * 2.0, f32(index & 2u)); return FullscreenOutput(vec4<f32>(uv * vec2<f32>(2.0, -2.0) + vec2<f32>(-1.0, 1.0), 0.0, 1.0), uv); }`,`@group(0) @binding(4) var velocityDepth : texture_depth_2d;`,`@group(0) @binding(5) var<uniform> velocityView : View;`,ns.replace(/^#(?:define_import_path|import).*$/gm,``).replaceAll(`@group(1)`,`@group(0)`).replace(`flags : u32,`,`flags : u32,
  jitterUv : vec2<f32>,`).replace(`var sceneTemporal : texture_2d<f32>;`,`var sceneTemporal : texture_2d<u32>;`).replace(`floor(colorUv *`,`floor((colorUv + params.jitterUv) *`).replace(`textureLoad(sceneTemporal, samplePixel, 0)`,`sceneTemporalFromVelocity(samplePixel, velocityDepth, sceneTemporal, velocityView)`)].join(`
`),ds=`#define_import_path forgeax_view::smaa_blend

                                                                     
                                                                
fn smaaWeight(blendTexture: texture_2d<f32>, p: vec2<i32>) -> vec4<f32> {
  return textureLoad(blendTexture, clamp(p, vec2<i32>(0), vec2<i32>(textureDimensions(blendTexture)) - 1), 0);
}
fn smaaBlend(
  source: texture_2d<f32>,
  blendTexture: texture_2d<f32>,
  p: vec2<i32>,
) -> vec4<f32> {
  let current = smaaWeight(blendTexture, p);
  let a = vec4<f32>(current.r, smaaWeight(blendTexture, p + vec2<i32>(0, 1)).g, current.b, smaaWeight(blendTexture, p + vec2<i32>(1, 0)).a);
  let color = textureLoad(source, p, 0);
  if (dot(a, vec4<f32>(1.0)) < 0.00001) { return color; }
  var offset = vec2<f32>(select(-a.b, a.a, a.a > a.b), select(-a.r, a.g, a.g > a.r));
  if (abs(offset.x) > abs(offset.y)) { offset.y = 0.0; } else { offset.x = 0.0; }
  let q = clamp(p + vec2<i32>(sign(offset)), vec2<i32>(0), vec2<i32>(textureDimensions(source)) - 1);
                                                                                             
  return mix(color, textureLoad(source, q, 0), max(abs(offset.x), abs(offset.y)));
}
`.replace(/^#define_import_path[^\n]*\n/,``),fs={byteSize:160,exposureToneOffset:0,whiteBalanceOffset:16,fringeLutOffset:64,bloomOffset:80,vignetteOffset:96,vignetteColorOffset:112,finishOffset:128,policyOffset:144},ps=`vs_generator`,ms=`
struct ForgeaxGeneratorVertex { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vs_generator(@builtin(vertex_index) i: u32) -> ForgeaxGeneratorVertex {
  let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
  var result: ForgeaxGeneratorVertex;
  result.position = vec4<f32>(p * vec2<f32>(2.0, -2.0) + vec2<f32>(-1.0, 1.0), 0.0, 1.0);
  result.uv = p;
  return result;
}`,hs=4,gs=`
@group(0) @binding(0) var<storage, read_write> generatorVolume: array<u32>;
@group(0) @binding(1) var<uniform> generatorExtent: vec4<u32>;

@compute @workgroup_size(4, 4, 4)
fn ${m}(@builtin(global_invocation_id) id: vec3<u32>) {
  let extent = generatorExtent.xyz;
  let x = id.x * 4u;
  if (x >= extent.x || id.y >= extent.y || id.z >= extent.z) { return; }
  var texels = 0u;
  for (var lane = 0u; lane < 4u; lane += 1u) {
    if (x + lane < extent.x) {
      let p = vec3<u32>(x + lane, id.y, id.z);
      let value = u32(floor(clamp(volumeValue(p, extent), 0.0, 1.0) * 255.0 + 0.5));
      texels |= value << (8u * lane);
    }
  }
  generatorVolume[(id.z * extent.y + id.y) * generatorExtent.w + id.x] = texels;
}`,_s={none:0,reinhardExtended:1,linear:2,cineon:3,acesFilmic:4,agx:5,neutral:6,reinhard:7,ueFilmic:8},vs={byteSize:32,exposureOffset:0,whitePointOffset:4,modeOffset:8,ditherOffset:12,outputGamutOffset:16,outputWidthOffset:24,outputHeightOffset:28},ys=`@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var dilated: texture_2d<f32>;
@group(0) @binding(2) var previousGuide: texture_2d<f32>;
@group(0) @binding(3) var previousMoire: texture_2d<f32>;
@group(0) @binding(4) var previousTemporal: texture_2d<f32>;
@group(0) @binding(5) var coverage: texture_2d<f32>;
@group(0) @binding(6) var dilatedEdgeTex: texture_2d<f32>;
@group(0) @binding(7) var linearSampler: sampler;
@group(0) @binding(8) var<uniform> params: TsrParams;
@group(0) @binding(9) var inputOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(10) var historyOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(11) var moireOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(12) var decimateOutput: texture_storage_2d<rgba8unorm, write>;

                                                                                                 
var<workgroup> analyzeGcsTile: array<vec2<u32>, 144>;
var<workgroup> analyzeDilatedMotionTile: array<vec2<f32>, 100>;

fn tsrAnalyzeGcs(p: vec2<i32>, origin: vec2<i32>) -> vec3<f32> {
  let local = p - origin;
  let packed = analyzeGcsTile[u32(local.y * 12 + local.x)];
  return vec3<f32>(unpack2x16float(packed.x), unpack2x16float(packed.y).x);
}

fn tsrAnalyzeDilatedMotion(p: vec2<i32>, origin: vec2<i32>) -> vec2<f32> {
  let local = p - origin;
  return analyzeDilatedMotionTile[u32(local.y * 10 + local.x)];
}

fn tsrPackGcs(g: vec3<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(g.xy), pack2x16float(vec2<f32>(g.z, 0.0)));
}

@compute @workgroup_size(8, 8)
fn tsr_analyze(@builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>, @builtin(local_invocation_index) lane: u32) {
  let inputExtent = vec2<i32>(params.inputSize);
  let maxIn = inputExtent - vec2<i32>(1);
  let exposure = tsrExposure(params.flicker.z);
  let groupUv = (vec2<f32>(group.xy * 8u) + 0.5) / params.inputSize + params.jitter;
  let tileOrigin = vec2<i32>(floor(groupUv * params.inputSize - 1.5));

                                                                             
  let y0 = (lane * 5462u) >> 16u;
  let x0 = lane - y0 * 12u;
  analyzeGcsTile[lane] = tsrPackGcs(tsrLinearToGcs(
    textureLoad(scene, clamp(tileOrigin + vec2<i32>(i32(x0), i32(y0)), vec2<i32>(0), maxIn), 0).rgb * exposure));
  let n1 = lane + 64u;
  let y1 = (n1 * 5462u) >> 16u;
  let x1 = n1 - y1 * 12u;
  analyzeGcsTile[n1] = tsrPackGcs(tsrLinearToGcs(
    textureLoad(scene, clamp(tileOrigin + vec2<i32>(i32(x1), i32(y1)), vec2<i32>(0), maxIn), 0).rgb * exposure));
  let n2 = lane + 128u;
  if (n2 < 144u) {
    let y2 = (n2 * 5462u) >> 16u;
    let x2 = n2 - y2 * 12u;
    analyzeGcsTile[n2] = tsrPackGcs(tsrLinearToGcs(
      textureLoad(scene, clamp(tileOrigin + vec2<i32>(i32(x2), i32(y2)), vec2<i32>(0), maxIn), 0).rgb * exposure));
  }

                                                                                        
  let dilatedOrigin = vec2<i32>(group.xy * 8u) - vec2<i32>(1);
  let dy0 = (lane * 6554u) >> 16u;
  let dx0 = lane - dy0 * 10u;
  analyzeDilatedMotionTile[lane] = textureLoad(
    dilated, clamp(dilatedOrigin + vec2<i32>(i32(dx0), i32(dy0)), vec2<i32>(0), maxIn), 0).xy;
  if (lane < 36u) {
    let dn1 = lane + 64u;
    let dy1 = (dn1 * 6554u) >> 16u;
    let dx1 = dn1 - dy1 * 10u;
    analyzeDilatedMotionTile[dn1] = textureLoad(
      dilated, clamp(dilatedOrigin + vec2<i32>(i32(dx1), i32(dy1)), vec2<i32>(0), maxIn), 0).xy;
  }
  workgroupBarrier();
  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let pixel = vec2<i32>(id.xy);
  let result = tsrAnalyze(pixel, tileOrigin, dilatedOrigin);
  textureStore(inputOutput, pixel, result.input);
  textureStore(historyOutput, pixel, result.history);
  textureStore(moireOutput, pixel, result.moire);
  textureStore(decimateOutput, pixel, result.decimate);
}
`,bs=`                                                                        
                                                                                                
                                                                                                
                                                                 
struct TsrAnalysisResult {
  @location(0) input: vec4<f32>,
  @location(1) history: vec4<f32>,
  @location(2) moire: vec4<f32>,
  @location(3) decimate: vec4<f32>,
};
                                                                                               
fn tsrRand3dPcg16(p: vec3<i32>) -> vec3<u32> {
  var v = vec3<u32>(p) * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v >> vec3<u32>(16u);
}
fn tsrLoadDilated(p: vec2<i32>) -> vec4<f32> {
  return textureLoad(dilated, clamp(p, vec2<i32>(0), vec2<i32>(params.inputSize) - 1), 0);
}
                                                                                                       
                                                                                                  
                            
fn tsrEdgePair(center: vec2<f32>, pixel: vec2<i32>, offset: vec2<i32>, dilatedOrigin: vec2<i32>) -> f32 {
  let offF = vec2<f32>(offset);
  let a = center - tsrAnalyzeDilatedMotion(pixel + offset, dilatedOrigin) * params.inputSize;
  let b = center - tsrAnalyzeDilatedMotion(pixel - offset, dilatedOrigin) * params.inputSize;
  let overlapA = 1.0 - dot(saturate(abs(a * offF)), vec2<f32>(1.0));
  let overlapB = 1.0 - dot(saturate(abs(b * (-offF))), vec2<f32>(1.0));
  return min(overlapA, overlapB);
}

fn tsrNeighbourhoodEdge(pixel: vec2<i32>, dilatedOrigin: vec2<i32>) -> f32 {
  let center = tsrAnalyzeDilatedMotion(pixel, dilatedOrigin) * params.inputSize;
  let e0 = tsrEdgePair(center, pixel, vec2<i32>(-1, -1), dilatedOrigin);
  let e1 = tsrEdgePair(center, pixel, vec2<i32>(0, -1), dilatedOrigin);
  let e2 = tsrEdgePair(center, pixel, vec2<i32>(1, -1), dilatedOrigin);
  let e3 = tsrEdgePair(center, pixel, vec2<i32>(-1, 0), dilatedOrigin);
  return saturate(min(min(e0, e1), min(e2, e3)) * 1.1);
}
                                                                                                      
                                                                                                  
fn tsrCatmullGuide(uv: vec2<f32>) -> vec4<f32> {
  let size = vec2<f32>(textureDimensions(previousGuide));
  let inverse = 1.0 / size;
  let coordinate = uv * size;
  let origin = floor(coordinate - 0.5) + 1.0;
  let f = coordinate - origin;
  let f2 = f * f;
  let t0 = (0.25 * f2 - 0.0625) * (1.125 - 0.5 * f2.yx);
  let w0 = t0 - 2.0 * f * t0;
  let w3 = t0 + 2.0 * f * t0;
  let centerUv = (origin - 0.5) * inverse;
  let tap = ((1.25 - f2) * f + 0.5) * inverse;
  let low = 0.5 * inverse;
  let high = (params.previousInputSize - 0.5) * inverse;
  let center = 1.0 - w0.x - w3.x - w0.y - w3.y;
  return
    textureSampleLevel(previousGuide, linearSampler, clamp(centerUv + vec2<f32>(-inverse.x, tap.y), low, high), 0.0) * w0.x +
    textureSampleLevel(previousGuide, linearSampler, clamp(centerUv + vec2<f32>(2.0 * inverse.x, tap.y), low, high), 0.0) * w3.x +
    textureSampleLevel(previousGuide, linearSampler, clamp(centerUv + tap, low, high), 0.0) * center +
    textureSampleLevel(previousGuide, linearSampler, clamp(centerUv + vec2<f32>(tap.x, -inverse.y), low, high), 0.0) * w0.y +
    textureSampleLevel(previousGuide, linearSampler, clamp(centerUv + vec2<f32>(tap.x, 2.0 * inverse.y), low, high), 0.0) * w3.y;
}
fn tsrAnalyze(pixel: vec2<i32>, tileOrigin: vec2<i32>, dilatedOrigin: vec2<i32>) -> TsrAnalysisResult {
  let uv = (vec2<f32>(pixel) + 0.5) / params.inputSize;
  let currentUv = uv + params.jitter;
                                                                                   
  let dilatedTuple = tsrLoadDilated(pixel);
  let dilatedEdge = textureLoad(dilatedEdgeTex, pixel, 0);
  let inputGeometry = TsrGeometry(dilatedTuple, dilatedEdge.b > 0.5);
  var geometry = inputGeometry;
  if (params.hasCoverage != 0u) {
    let ratio=vec2<f32>(textureDimensions(coverage))/params.inputSize;
    let scale=max(ratio.x,ratio.y);
    let radius=min(3,i32(ceil(scale)))+i32(ceil(max(scale-1.0,0.0)*0.5));
    let full=tsrClosestTemporal(coverage,currentUv,radius);
    if (full.packed.z >= 0.0) { geometry = full; }
                                                                      
                                                                        
    if (inputGeometry.packed.z >= 0.0 && inputGeometry.packed.w >= 1.0) { geometry = inputGeometry; }
  }
  let temporal = unpackSceneTemporalV1(geometry.packed);
                                                                                             
                                                                                              
  let reprojection = tsrReproject(temporal, previousTemporal, uv, temporal.motionUv,
    params.depthModel, params.clipToPrevClip, params.projectionZ, geometry.depthEdge);
  let previousUv = uv - reprojection.motionUv;
  let previousGuideUv = previousUv * params.previousInputSize /
    vec2<f32>(textureDimensions(previousGuide));
  let valid = params.historyValid != 0u && params.analysisValid != 0u && reprojection.matches;
  let maxIn = vec2<i32>(params.inputSize) - vec2<i32>(1);
                                                                                                     
  let position = currentUv * params.inputSize;
  let base = vec2<i32>(floor(position - 1.5));
  let baseF = vec2<f32>(base) + 0.5 - position;
  let wx0 = clamp(2.0 - abs(baseF.x), 0.0, 1.0);
  let wx1 = clamp(2.0 - abs(baseF.x + 1.0), 0.0, 1.0);
  let wx2 = clamp(2.0 - abs(baseF.x + 2.0), 0.0, 1.0);
  let wx3 = clamp(2.0 - abs(baseF.x + 3.0), 0.0, 1.0);
  let wy0 = clamp(2.0 - abs(baseF.y), 0.0, 1.0);
  let wy1 = clamp(2.0 - abs(baseF.y + 1.0), 0.0, 1.0);
  let wy2 = clamp(2.0 - abs(baseF.y + 2.0), 0.0, 1.0);
  let wy3 = clamp(2.0 - abs(baseF.y + 3.0), 0.0, 1.0);
  let x0 = clamp(base.x, 0, maxIn.x);
  let x1 = clamp(base.x + 1, 0, maxIn.x);
  let x2 = clamp(base.x + 2, 0, maxIn.x);
  let x3 = clamp(base.x + 3, 0, maxIn.x);
  let y0 = clamp(base.y, 0, maxIn.y);
  let y1 = clamp(base.y + 1, 0, maxIn.y);
  let y2 = clamp(base.y + 2, 0, maxIn.y);
  let y3 = clamp(base.y + 3, 0, maxIn.y);
  let row0 = tsrAnalyzeGcs(vec2<i32>(x0, y0), tileOrigin) * wx0 + tsrAnalyzeGcs(vec2<i32>(x1, y0), tileOrigin) * wx1 +
    tsrAnalyzeGcs(vec2<i32>(x2, y0), tileOrigin) * wx2 + tsrAnalyzeGcs(vec2<i32>(x3, y0), tileOrigin) * wx3;
  let row1 = tsrAnalyzeGcs(vec2<i32>(x0, y1), tileOrigin) * wx0 + tsrAnalyzeGcs(vec2<i32>(x1, y1), tileOrigin) * wx1 +
    tsrAnalyzeGcs(vec2<i32>(x2, y1), tileOrigin) * wx2 + tsrAnalyzeGcs(vec2<i32>(x3, y1), tileOrigin) * wx3;
  let row2 = tsrAnalyzeGcs(vec2<i32>(x0, y2), tileOrigin) * wx0 + tsrAnalyzeGcs(vec2<i32>(x1, y2), tileOrigin) * wx1 +
    tsrAnalyzeGcs(vec2<i32>(x2, y2), tileOrigin) * wx2 + tsrAnalyzeGcs(vec2<i32>(x3, y2), tileOrigin) * wx3;
  let row3 = tsrAnalyzeGcs(vec2<i32>(x0, y3), tileOrigin) * wx0 + tsrAnalyzeGcs(vec2<i32>(x1, y3), tileOrigin) * wx1 +
    tsrAnalyzeGcs(vec2<i32>(x2, y3), tileOrigin) * wx2 + tsrAnalyzeGcs(vec2<i32>(x3, y3), tileOrigin) * wx3;
  let meanGcs = (row0 * wy0 + row1 * wy1 + row2 * wy2 + row3 * wy3) * (1.0 / 9.0);
  var reprojectedGuide = vec4<f32>(0.0);
  if (params.analysisValid != 0u) {
    reprojectedGuide = tsrCatmullGuide(previousGuideUv);
  }
  let oldGuide = reprojectedGuide.rgb;
                                                                                                     
                                                                                                   
                                                                           
  var reprojectedMoire = vec4<f32>(0.0);
  if (params.analysisValid != 0u) {
    let moireSize = vec2<f32>(textureDimensions(previousMoire));
    let random = vec2<f32>(tsrRand3dPcg16(vec3<i32>(pixel, i32(params.frameIndex % 8u))).xy) * (1.0 / 65536.0);
    let moireUv = previousUv * params.previousInputSize / moireSize + (random - 0.5) / moireSize;
    reprojectedMoire = textureLoad(previousMoire, tsrPixel(moireUv, textureDimensions(previousMoire)), 0);
  }
                                                                                                                
  let preliminary = dilatedEdge.r;
  var velocityEdge = 1.0;
  if (dilatedEdge.g > 0.5) {
    velocityEdge = select(tsrNeighbourhoodEdge(pixel, dilatedOrigin), preliminary, preliminary > 0.9);
  }
  let historyUncertainty = select(0.0, reprojectedGuide.a, params.historyValid != 0u && params.analysisValid != 0u);
  return TsrAnalysisResult(vec4<f32>(meanGcs, 1.0),
    vec4<f32>(oldGuide, select(0.0, 1.0, valid)),
    reprojectedMoire,
    vec4<f32>(velocityEdge, historyUncertainty, 0.0, 0.0));
}
`,xs=`@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var dilated: texture_2d<f32>;
@group(0) @binding(2) var previousGuide: texture_2d<f32>;
@group(0) @binding(3) var previousMoire: texture_2d<f32>;
@group(0) @binding(4) var previousTemporal: texture_2d<f32>;
@group(0) @binding(5) var coverage: texture_2d<f32>;
@group(0) @binding(6) var dilatedEdgeTex: texture_2d<f32>;
@group(0) @binding(7) var linearSampler: sampler;
@group(0) @binding(8) var<uniform> params: TsrParams;

fn tsrAnalyzeGcs(p: vec2<i32>, origin: vec2<i32>) -> vec3<f32> {
  return tsrLinearToGcs(textureLoad(scene, p, 0).rgb * tsrExposure(params.flicker.z));
}
fn tsrAnalyzeDilatedMotion(p: vec2<i32>, origin: vec2<i32>) -> vec2<f32> {
  return textureLoad(dilated, clamp(p, vec2<i32>(0), vec2<i32>(params.inputSize) - 1), 0).xy;
}
@fragment
fn tsr_analyze_fragment(@builtin(position) position: vec4<f32>) -> TsrAnalysisResult {
  return tsrAnalyze(vec2<i32>(position.xy), vec2<i32>(0), vec2<i32>(0));
}
`,Ss=`                                                                                   
                                                                                         
@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrHistory: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var<uniform> params: TsrParams;
@group(0) @binding(4) var clampedInput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var clampedHistory: texture_storage_2d<rgba16float, write>;

var<workgroup> rcTileA: array<vec2<u32>, 400>;
var<workgroup> rcTileB: array<vec2<u32>, 400>;

fn rcPack3(v: vec3<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(vec2<f32>(v.z, 0.0)));
}
fn rcUnpack3(p: vec2<u32>) -> vec3<f32> {
  return vec3<f32>(unpack2x16float(p.x), unpack2x16float(p.y).x);
}
fn rcDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn rcRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}

struct RcPair {
  a: vec2<u32>,
  b: vec2<u32>,
};

fn rcStep1(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> RcPair {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = rcUnpack3(rcTileA[u32(y0 + x0)]); var b = rcUnpack3(rcTileB[u32(y0 + x0)]);
  var inLo = a; var inHi = a; var hiLo = b; var hiHi = b;
  a = rcUnpack3(rcTileA[u32(y0 + x1)]); b = rcUnpack3(rcTileB[u32(y0 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y0 + x2)]); b = rcUnpack3(rcTileB[u32(y0 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y1 + x0)]); b = rcUnpack3(rcTileB[u32(y1 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  let cA = rcUnpack3(rcTileA[u32(y1 + x1)]); let cB = rcUnpack3(rcTileB[u32(y1 + x1)]);
  inLo = min(inLo, cA); inHi = max(inHi, cA); hiLo = min(hiLo, cB); hiHi = max(hiHi, cB);
  a = rcUnpack3(rcTileA[u32(y1 + x2)]); b = rcUnpack3(rcTileB[u32(y1 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y2 + x0)]); b = rcUnpack3(rcTileB[u32(y2 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y2 + x1)]); b = rcUnpack3(rcTileB[u32(y2 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y2 + x2)]); b = rcUnpack3(rcTileB[u32(y2 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  return RcPair(rcPack3(tsrFastClamp(cB, inLo, inHi)), rcPack3(tsrFastClamp(cA, hiLo, hiHi)));
}

@compute @workgroup_size(16, 16)
fn tsr_clamp(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let tileOrigin = vec2<i32>(group.xy * 16u) - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  let p0 = tileOrigin + rcDivMod20(lane);
  rcTileA[lane] = rcPack3(tsrSmcs(tsrLoadIn(tsrInput, p0).rgb));
  rcTileB[lane] = rcPack3(tsrSmcs(tsrLoadIn(tsrHistory, p0).rgb));
  if (lane < 144u) {
    let n1 = lane + 256u;
    let p1 = tileOrigin + rcDivMod20(n1);
    rcTileA[n1] = rcPack3(tsrSmcs(tsrLoadIn(tsrInput, p1).rgb));
    rcTileB[n1] = rcPack3(tsrSmcs(tsrLoadIn(tsrHistory, p1).rgb));
  }
  workgroupBarrier();

  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;
  let cIdx = u32(cy * 20 + cx);
  let ownA = rcUnpack3(rcTileA[cIdx]);
  let ownB = rcUnpack3(rcTileB[cIdx]);
  let r0 = rcStep1(cx, cy, minL, maxL);
  var r1 = RcPair(vec2<u32>(0u), vec2<u32>(0u));
  var rPos = vec2<i32>(0);
  if (lane < 68u) {
    rPos = rcRing18(lane);
    r1 = rcStep1(rPos.x, rPos.y, minL, maxL);
  }
  workgroupBarrier();
  rcTileA[cIdx] = r0.a; rcTileB[cIdx] = r0.b;
  if (lane < 68u) {
    let ri = u32(rPos.y * 20 + rPos.x);
    rcTileA[ri] = r1.a; rcTileB[ri] = r1.b;
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);

  var a = rcUnpack3(rcTileA[u32(y0 + x0)]); var b = rcUnpack3(rcTileB[u32(y0 + x0)]);
  var inLo = a; var inHi = a; var hiLo = b; var hiHi = b;
  a = rcUnpack3(rcTileA[u32(y0 + x1)]); b = rcUnpack3(rcTileB[u32(y0 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y0 + x2)]); b = rcUnpack3(rcTileB[u32(y0 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y1 + x0)]); b = rcUnpack3(rcTileB[u32(y1 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y1 + x1)]); b = rcUnpack3(rcTileB[u32(y1 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y1 + x2)]); b = rcUnpack3(rcTileB[u32(y1 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y2 + x0)]); b = rcUnpack3(rcTileB[u32(y2 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y2 + x1)]); b = rcUnpack3(rcTileB[u32(y2 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rcUnpack3(rcTileA[u32(y2 + x2)]); b = rcUnpack3(rcTileB[u32(y2 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  let pixel = vec2<i32>(id.xy);
  textureStore(clampedInput, pixel, vec4<f32>(tsrFastClamp(ownA, inLo, inHi), 1.0));
  textureStore(clampedHistory, pixel, vec4<f32>(tsrFastClamp(ownB, hiLo, hiHi), 1.0));
}
`,Cs=`@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrHistory: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var<uniform> params: TsrParams;

@fragment
fn tsr_clamp_fragment(@builtin(position) position: vec4<f32>) -> TsrClampResult {
  let p = vec2<i32>(position.xy);
  return tsrClamp(tsrInput, tsrHistory, p);
}
`,Y=`                                                                            
const TSR_HISTORY_SAMPLE_COUNT: f32 = 16.0;
const TSR_REJECTED_SAMPLE_COUNT: f32 = 2.0;
const TSR_VELOCITY_SAMPLE_COUNT: f32 = 4.0;

struct TsrParams {
  jitter: vec2<f32>,
  previousJitter: vec2<f32>,
  inputSize: vec2<f32>,
  previousInputSize: vec2<f32>,
  historyValid: u32,
  analysisValid: u32,
  frameIndex: u32,
  hasSecondary: u32,
  hasCoverage: u32,
  deltaSeconds: f32,
  outputSize: vec2<f32>,
                                                                                                                                         
  depthModel: vec4<f32>,
                                                                                               
                                                                                           
  flicker: vec4<f32>,
                                                                                                 
                                               
  clipToPrevClip: mat4x4<f32>,
  rotationalClipToPrevClip: mat4x4<f32>,
                                                                                                    
  projectionZ: vec4<f32>,
                                                                                                    
                                                                                          
  clipToResurrectionClip: mat4x4<f32>,
  resurrection: vec4<u32>,
};

                                                                                           
                                                                                                        
fn tsrDecisionSpatial(a: f32) -> bool { return (u32(round(a * 255.0)) & 1u) != 0u; }
fn tsrDecisionResurrected(a: f32) -> bool { return (u32(round(a * 255.0)) & 2u) != 0u; }

                                                                                
fn tsrExposure(exposure: f32) -> f32 { return select(exposure, 1.0, exposure <= 0.0); }

                                                                                         
                                                                                   
fn tsrAaEncode(offset: vec2<f32>) -> vec2<f32> {
  let q = clamp(round(offset * 14.0) + 8.0, vec2<f32>(1.0), vec2<f32>(15.0));
  return select(q * (1.0 / 255.0), vec2<f32>(0.0), offset == vec2<f32>(0.0));
}
fn tsrAaDecode(encoded: vec2<f32>) -> vec2<f32> {
  let q = round(encoded * 255.0);
  return select((q - 8.0) * (0.5 / 7.0), vec2<f32>(0.0), q < vec2<f32>(0.5));
}

fn tsrScreenToUv(ndc: vec2<f32>) -> vec2<f32> { return vec2<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5); }
                                                                        
fn tsrClipAtDepth(ndc: vec2<f32>, viewDepth: f32, projectionZ: vec4<f32>) -> vec4<f32> {
  let viewZ = -viewDepth;
  let w = projectionZ.z * viewZ + projectionZ.w;
  return vec4<f32>(ndc * w, projectionZ.x * viewZ + projectionZ.y, w);
}
                                                                                                  
                                                                          
fn tsrResurrectionScreen(uv: vec2<f32>, viewDepth: f32, clipToResurrectionClip: mat4x4<f32>,
  projectionZ: vec4<f32>) -> vec3<f32> {
  let ndc = vec2<f32>(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  let clip = clipToResurrectionClip * tsrClipAtDepth(ndc, viewDepth, projectionZ);
  return vec3<f32>(clip.xy / clip.w, clip.w);
}

fn tsrLuma(c: vec3<f32>) -> f32 {
  return dot(c, vec3<f32>(0.2126, 0.7152, 0.0722));
}

                                                                       
fn tsrGuide(c: vec3<f32>) -> vec3<f32> {
  let safe = clamp(c, vec3<f32>(0.0), vec3<f32>(65504.0));
                                                                           
                                                                       
  return log2(vec3<f32>(1.0) + safe) / 16.0;
}

                                                                                      
                                                                                        
const TSR_GCS_SCALE: f32 = 0.17;
const TSR_MAX_HALF: f32 = 65504.0;
                                                                                                   
                                                                                                     
                                                                                             
fn tsrHdrWeightY(luma: f32, exposure: f32) -> f32 {
  return max(0.0001, 1.0/(luma*exposure + 4.0));
}
fn tsrLuma4(c: vec3<f32>) -> f32 { return 2.0*c.g + c.r + c.b; }
fn tsrHdrWeight4(c: vec3<f32>, exposure: f32) -> f32 { return tsrHdrWeightY(tsrLuma4(c), exposure); }
fn tsrLinearToGcs(c: vec3<f32>) -> vec3<f32> {
  let safe = clamp(c, vec3<f32>(0.0), vec3<f32>(TSR_MAX_HALF));
  return safe / (safe + vec3<f32>(TSR_GCS_SCALE));
}
fn tsrGcsToLinear(g: vec3<f32>) -> vec3<f32> {
  return g * min(vec3<f32>(TSR_GCS_SCALE) / max(vec3<f32>(1.0) - g, vec3<f32>(1e-6)), vec3<f32>(TSR_MAX_HALF));
}
                                                                           
fn tsrAddPerceptionAdd(c: vec3<f32>) -> vec3<f32> { return c / (c + vec3<f32>(1.0)); }
fn tsrRemovePerceptionAdd(c: vec3<f32>) -> vec3<f32> {
  return c * min(vec3<f32>(1.0) / max(vec3<f32>(1.0) - c, vec3<f32>(1e-6)), vec3<f32>(TSR_MAX_HALF));
}
                                                               
fn tsrFastClamp(x: vec3<f32>, low: vec3<f32>, high: vec3<f32>) -> vec3<f32> {
  return min(max(x, low), high);
}

                                                                                                         
                                                                                    
fn tsrFlickerLuma(c: vec3<f32>) -> f32 {
  let g = tsrLinearToGcs(c);
  return sqrt(dot(g * g, vec3<f32>(1.0 / 3.0)));
}

fn tsrGuideToLinear(g: vec3<f32>) -> vec3<f32> {
  return exp2(g * 16.0) - vec3<f32>(1.0);
}

fn tsrInside(uv: vec2<f32>) -> bool {
  return all(uv >= vec2<f32>(0.0)) && all(uv < vec2<f32>(1.0));
}

fn tsrPixel(uv: vec2<f32>, size: vec2<u32>) -> vec2<i32> {
  return clamp(vec2<i32>(uv * vec2<f32>(size)), vec2<i32>(0), vec2<i32>(size) - 1);
}

                                                                                                    
                                                                                          
                                                                                                   
                                                                                                
                                                                                               
                                                                                             
                                                                             
fn tsrParallaxTap(sample: SceneTemporalV1, depth: f32, depthErrorAbs: f32, depthModel: vec4<f32>,
  sizeF: vec2<f32>, motionUv: vec2<f32>, allowVelocityMatch: bool) -> f32 {
  if (!sample.validDepth || !sample.motionValid) { return 0.0; }
  let historyRadius = depthModel.x * sample.viewDepth + depthModel.y;
  let epsilon = max(historyRadius * 6.0 + depthErrorAbs, max(0.005, depth * 0.005));
  let depthRejection = saturate(2.0 - abs(sample.viewDepth - depth) / epsilon);
  let velDiff = length((sample.motionUv - motionUv) * sizeF);
  let minParallaxMask = select(0.0, saturate(1.0 - velDiff * 4.0), allowVelocityMatch);
  return max(depthRejection, minParallaxMask);
}

fn tsrParallaxMask(previous: texture_2d<f32>, previousUv: vec2<f32>, depth: f32,
  depthModel: vec4<f32>, motionUv: vec2<f32>, allowVelocityMatch: bool) -> f32 {
  let size = vec2<i32>(textureDimensions(previous));
  let sizeF = vec2<f32>(size);
  let maxP = size - vec2<i32>(1);
  let position = previousUv * sizeF - vec2<f32>(0.5);
  let base = vec2<i32>(floor(position));
  let fraction = position - vec2<f32>(base);
  let ortho = depthModel.z > 0.0;
  let radius = depthModel.x * depth + depthModel.y;
  let depthErrorAbs = abs(select(depth - 1.0 / (2.0 / depth - 1.0 / (depth + radius * 2.0)), radius * 2.0, ortho));
  let fx0 = 1.0 - fraction.x;
  let fy0 = 1.0 - fraction.y;
  let s00 = unpackSceneTemporalV1(textureLoad(previous, clamp(base, vec2<i32>(0), maxP), 0));
  let s10 = unpackSceneTemporalV1(textureLoad(previous, clamp(base + vec2<i32>(1, 0), vec2<i32>(0), maxP), 0));
  let s01 = unpackSceneTemporalV1(textureLoad(previous, clamp(base + vec2<i32>(0, 1), vec2<i32>(0), maxP), 0));
  let s11 = unpackSceneTemporalV1(textureLoad(previous, clamp(base + vec2<i32>(1, 1), vec2<i32>(0), maxP), 0));
  return
    (fx0 * fy0) * tsrParallaxTap(s00, depth, depthErrorAbs, depthModel, sizeF, motionUv, allowVelocityMatch) +
    (fraction.x * fy0) * tsrParallaxTap(s10, depth, depthErrorAbs, depthModel, sizeF, motionUv, allowVelocityMatch) +
    (fx0 * fraction.y) * tsrParallaxTap(s01, depth, depthErrorAbs, depthModel, sizeF, motionUv, allowVelocityMatch) +
    (fraction.x * fraction.y) * tsrParallaxTap(s11, depth, depthErrorAbs, depthModel, sizeF, motionUv, allowVelocityMatch);
}

struct TsrGeometry {
  packed: vec4<f32>,
  depthEdge: bool,
};

fn tsrExpectedPrevDepth(uv: vec2<f32>, depth: f32, depthModel: vec4<f32>,
  clipToPrevClip: mat4x4<f32>, projectionZ: vec4<f32>) -> f32 {
  if (depthModel.z > 0.0 || abs(projectionZ.z) < 0.5) { return depth; }
  let ndc = vec2<f32>(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  let prevClip = clipToPrevClip * tsrClipAtDepth(ndc, depth, projectionZ);
  return select(depth, prevClip.w, prevClip.w > 1e-4 && prevClip.w < 1e30);
}

struct TsrReprojection {
  motionUv: vec2<f32>,
                                                                                        
  matches: bool,
                                                                                                      
  usable: bool,
};

                                                                                                
                                                                   
fn tsrReproject(a: SceneTemporalV1, previous: texture_2d<f32>, uv: vec2<f32>, motionUv: vec2<f32>,
  depthModel: vec4<f32>, clipToPrevClip: mat4x4<f32>, projectionZ: vec4<f32>, edge: bool) -> TsrReprojection {
  let previousUv = uv - motionUv;
  if (!tsrInside(previousUv) || !a.validDepth || !a.motionValid) {
    return TsrReprojection(motionUv, false, false);
  }
  let size = vec2<i32>(textureDimensions(previous));
  let sizeF = vec2<f32>(size);
  let maxP = size - vec2<i32>(1);
  let speed = length(motionUv * sizeF);
  let expectedDepth = tsrExpectedPrevDepth(uv, a.viewDepth, depthModel, clipToPrevClip, projectionZ);
  let position = previousUv * sizeF - vec2<f32>(0.5);
  let base = vec2<i32>(floor(position));
  let fraction = position - vec2<f32>(base);
  let s00 = unpackSceneTemporalV1(textureLoad(previous, clamp(base, vec2<i32>(0), maxP), 0));
  let s10 = unpackSceneTemporalV1(textureLoad(previous, clamp(base + vec2<i32>(1, 0), vec2<i32>(0), maxP), 0));
  let s01 = unpackSceneTemporalV1(textureLoad(previous, clamp(base + vec2<i32>(0, 1), vec2<i32>(0), maxP), 0));
  let s11 = unpackSceneTemporalV1(textureLoad(previous, clamp(base + vec2<i32>(1, 1), vec2<i32>(0), maxP), 0));
                                                                                              
  let nearestValid = select(
    select(s00.validDepth, s10.validDepth, fraction.x >= 0.5),
    select(s01.validDepth, s11.validDepth, fraction.x >= 0.5),
    fraction.y >= 0.5,
  );
  if (!nearestValid) {
    if (edge && speed < 0.25) { return TsrReprojection(motionUv, true, true); }
  } else {
    let ortho = depthModel.z > 0.0;
    let radius = depthModel.x * expectedDepth + depthModel.y;
    let depthErrorAbs = abs(select(expectedDepth - 1.0 / (2.0 / expectedDepth - 1.0 / (expectedDepth + radius * 2.0)), radius * 2.0, ortho));
    let fx0 = 1.0 - fraction.x;
    let fy0 = 1.0 - fraction.y;
    let mask =
      (fx0 * fy0) * tsrParallaxTap(s00, expectedDepth, depthErrorAbs, depthModel, sizeF, a.motionUv, true) +
      (fraction.x * fy0) * tsrParallaxTap(s10, expectedDepth, depthErrorAbs, depthModel, sizeF, a.motionUv, true) +
      (fx0 * fraction.y) * tsrParallaxTap(s01, expectedDepth, depthErrorAbs, depthModel, sizeF, a.motionUv, true) +
      (fraction.x * fraction.y) * tsrParallaxTap(s11, expectedDepth, depthErrorAbs, depthModel, sizeF, a.motionUv, true);
    if (mask >= 0.5) { return TsrReprojection(motionUv, true, true); }
  }
                                                                                           
  var found = vec3<f32>(0.0);
  var closest = expectedDepth;
  if (s00.validDepth && s00.motionValid && s00.viewDepth < closest) { closest = s00.viewDepth; found = vec3<f32>(s00.motionUv, 1.0); }
  if (s10.validDepth && s10.motionValid && s10.viewDepth < closest) { closest = s10.viewDepth; found = vec3<f32>(s10.motionUv, 1.0); }
  if (s01.validDepth && s01.motionValid && s01.viewDepth < closest) { closest = s01.viewDepth; found = vec3<f32>(s01.motionUv, 1.0); }
  if (s11.validDepth && s11.motionValid && s11.viewDepth < closest) { closest = s11.viewDepth; found = vec3<f32>(s11.motionUv, 1.0); }
  let filledUv = uv - found.xy;
  if (found.z > 0.0 && tsrInside(filledUv) &&
    tsrParallaxMask(previous, filledUv, expectedDepth, depthModel, motionUv, false) >= 0.5) {
    return TsrReprojection(found.xy, false, true);
  }
  return TsrReprojection(motionUv, false, false);
}

                                                                           
                                                                             
fn tsrClosestTemporal(source: texture_2d<f32>, uv: vec2<f32>, radius: i32) -> TsrGeometry {
  return tsrClosestTemporalAt(source, tsrPixel(uv, textureDimensions(source)), radius);
}

fn tsrClosestTemporalAt(source: texture_2d<f32>, center: vec2<i32>, radius: i32) -> TsrGeometry {
  let size = textureDimensions(source);
  var packed = textureLoad(source, center, 0);
                                                                             
  if (packed.z >= 0.0 && packed.w >= 1.0) { return TsrGeometry(packed,false); }
  var background = packed.z < 0.0;
  var farthest = packed.z;
  for (var y = -radius; y <= radius; y++) {
    for (var x = -radius; x <= radius; x++) {
      let p = clamp(center + vec2<i32>(x,y), vec2<i32>(0), vec2<i32>(size)-1);
      let candidate = textureLoad(source, p, 0);
      background = background || candidate.z < 0.0;
      farthest = max(farthest,candidate.z);
      if (candidate.z >= 0.0 && candidate.w < 2.0 &&
        (packed.z < 0.0 || candidate.z < packed.z)) {
        packed = candidate;
      }
    }
  }
  return TsrGeometry(packed, packed.z >= 0.0 && (background || farthest-packed.z > 0.0025+packed.z*0.01));
}
`,ws=`@group(0) @binding(0) var sceneTemporal: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;
@group(0) @binding(3) var dilatedOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var edgeOutput: texture_storage_2d<rgba8unorm, write>;

                                                                                          
                                                                          
var<workgroup> dilateTile: array<vec4<f32>, 100>;
var<workgroup> dilateZTile: array<f32, 100>;

fn tsrDilateSample(p: vec2<i32>, origin: vec2<i32>) -> vec4<f32> {
  let local = p - origin;
  return dilateTile[u32(local.y * 10 + local.x)];
}
fn tsrDilateZSample(p: vec2<i32>, origin: vec2<i32>) -> f32 {
  let local = p - origin;
  return dilateZTile[u32(local.y * 10 + local.x)];
}

@compute @workgroup_size(8, 8)
fn tsr_dilate(@builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>, @builtin(local_invocation_index) lane: u32) {
  let maxExtent = vec2<i32>(textureDimensions(sceneTemporal)) - vec2<i32>(1);
  let origin = vec2<i32>(group.xy * 8u) - vec2<i32>(1);
  let y0 = (lane * 6554u) >> 16u;
  let x0 = lane - y0 * 10u;
  let s0 = loadSceneTemporal(clamp(origin + vec2<i32>(i32(x0), i32(y0)), vec2<i32>(0), maxExtent));
  dilateTile[lane] = s0;
  dilateZTile[lane] = tsrDeviceZ(s0);
  if (lane < 36u) {
    let n1 = lane + 64u;
    let y1 = (n1 * 6554u) >> 16u;
    let x1 = n1 - y1 * 10u;
    let s1 = loadSceneTemporal(clamp(origin + vec2<i32>(i32(x1), i32(y1)), vec2<i32>(0), maxExtent));
    dilateTile[n1] = s1;
    dilateZTile[n1] = tsrDeviceZ(s1);
  }
  workgroupBarrier();
  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let p = vec2<i32>(id.xy);
  let result = tsrDilate(p, origin);
  textureStore(dilatedOutput, p, result.dilated);
  textureStore(edgeOutput, p, result.edge);
}
`,Ts=`                                                                                           
                                                                                          
                                                                          
                                                                         
                                                                                   
struct TsrDilateResult {
  @location(0) dilated: vec4<f32>,
  @location(1) edge: vec4<f32>,
};

                                                                                               
                                                                                               
                                                                   
fn tsrDeviceZAtDepth(depth: f32) -> f32 {
  return select(1.0 / depth, saturate(1.0 - depth / params.depthModel.z), params.depthModel.z > 0.0);
}
fn tsrTupleDepth(packed: vec4<f32>) -> f32 { return max(exp2(packed.z) - 1.0, 1e-6); }
fn tsrDeviceZ(packed: vec4<f32>) -> f32 {
  return select(tsrDeviceZAtDepth(tsrTupleDepth(packed)), 0.0, packed.z < 0.0);
}
                                                                                                    
fn tsrPixelDeviceZError(packed: vec4<f32>) -> f32 {
  let depth = tsrTupleDepth(packed);
  let radius = params.depthModel.x * depth + params.depthModel.y;
  return select(
    abs(tsrDeviceZAtDepth(depth + radius * 2.0) - tsrDeviceZAtDepth(depth)), 0.0, packed.z < 0.0);
}

fn tsrLoadTemporal(p: vec2<i32>) -> vec4<f32> {
  return loadSceneTemporal(clamp(p, vec2<i32>(0), vec2<i32>(textureDimensions(sceneTemporal)) - 1));
}

struct TsrClosest {
  packed: vec4<f32>,
  z: f32,
  key: i32,
};
                                                                                              
                                                                  
fn tsrConsider(best: ptr<function, TsrClosest>, candidate: vec4<f32>, offset: vec2<i32>) {
  let z = tsrDeviceZ(candidate);
  let key = (1 + offset.x) + 4 * (1 + offset.y);
  if (candidate.w < 2.0 && (z > (*best).z || (z == (*best).z && key > (*best).key))) {
    (*best).packed = candidate;
    (*best).z = z;
    (*best).key = key;
  }
}

                                                                                                   
                                                                               
                                                                                               
                                                
fn tsrIsMoving(tuple: vec4<f32>, pixel: vec2<i32>) -> f32 {
  let temporal = unpackSceneTemporalV1(tuple);
  if (!temporal.validDepth) { return 0.0; }
  if (!temporal.motionValid) { return 1.0; }
  let uv = (vec2<f32>(pixel) + 0.5) / params.inputSize;
  let ndc = vec2<f32>(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  let clip = tsrClipAtDepth(ndc, temporal.viewDepth, params.projectionZ);
  let staticClip = params.clipToPrevClip * clip;
  let rotationalClip = params.rotationalClipToPrevClip * clip;
                                                                                  
  if (abs(staticClip.w) < 1e-6 || abs(rotationalClip.w) < 1e-6) { return 0.0; }
  let staticUv = tsrScreenToUv(staticClip.xy / staticClip.w);
  let rotationalUv = tsrScreenToUv(rotationalClip.xy / rotationalClip.w);
  let worldPixels = length((uv - temporal.motionUv - staticUv) * params.inputSize);
  let parallaxPixels = length((rotationalUv - staticUv) * params.inputSize);
  let moving = max(saturate(worldPixels * 0.5 - 1.0),
    saturate(parallaxPixels * params.flicker.y - 0.5));
  return select(moving, 1.0, temporal.reactive > 0.0);
}

fn tsrConsiderZ(best: ptr<function, TsrClosest>, candidate: vec4<f32>, z: f32, offset: vec2<i32>) {
  let key = (1 + offset.x) + 4 * (1 + offset.y);
  if (candidate.w < 2.0 && (z > (*best).z || (z == (*best).z && key > (*best).key))) {
    (*best).packed = candidate;
    (*best).z = z;
    (*best).key = key;
  }
}

fn tsrDilatePair(best: ptr<function, TsrClosest>, center: vec2<i32>, origin: vec2<i32>, offset: vec2<i32>, error: f32) {
  let pa = center + offset;
  let pb = center - offset;
  let za = tsrDilateZSample(pa, origin);
  let zb = tsrDilateZSample(pb, origin);
  if ((za + zb) * 0.5 - (*best).z > max(abs(zb - za) * 0.25, error)) {
    tsrConsiderZ(best, tsrDilateSample(pa, origin), za, offset);
    tsrConsiderZ(best, tsrDilateSample(pb, origin), zb, -offset);
  }
}

fn tsrDilate(pixel: vec2<i32>, origin: vec2<i32>) -> TsrDilateResult {
  let center = pixel;
  let own = tsrDilateSample(center, origin);
  var best = TsrClosest(own, tsrDilateZSample(center, origin), 5);
                                                                                
  let vetoed = own.z >= 0.0 && own.w >= 1.0;
  if (!vetoed) {
    let error = tsrPixelDeviceZError(own);
                                                                       
    tsrDilatePair(&best, center, origin, vec2<i32>(1, 0), error);
    tsrDilatePair(&best, center, origin, vec2<i32>(0, 1), error);
    tsrDilatePair(&best, center, origin, vec2<i32>(1, 1), error);
    tsrDilatePair(&best, center, origin, vec2<i32>(1, -1), error);
  }
  let z00 = tsrDilateSample(center + vec2<i32>(-1, -1), origin).z;
  let z10 = tsrDilateSample(center + vec2<i32>(0, -1), origin).z;
  let z20 = tsrDilateSample(center + vec2<i32>(1, -1), origin).z;
  let z01 = tsrDilateSample(center + vec2<i32>(-1, 0), origin).z;
  let z21 = tsrDilateSample(center + vec2<i32>(1, 0), origin).z;
  let z02 = tsrDilateSample(center + vec2<i32>(-1, 1), origin).z;
  let z12 = tsrDilateSample(center + vec2<i32>(0, 1), origin).z;
  let z22 = tsrDilateSample(center + vec2<i32>(1, 1), origin).z;
  let minZ = min(min(min(z00, z10), min(z20, z01)), min(min(own.z, z21), min(z02, min(z12, z22))));
  let farthest = max(max(max(z00, z10), max(z20, z01)), max(max(own.z, z21), max(z02, max(z12, z22))));
  let background = minZ < 0.0;
  let depthEdge = !vetoed && best.packed.z >= 0.0 &&
    (background || farthest - best.packed.z > 0.0025 + best.packed.z * 0.01);
  let hasOffset = any(best.packed != own);
                                           
  let delta = (best.packed.xy - own.xy) * params.inputSize;
  let edge = saturate(1.1 - dot(abs(delta), vec2<f32>(1.1)));
  return TsrDilateResult(best.packed,
    vec4<f32>(edge, select(0.0, 1.0, hasOffset), select(0.0, 1.0, depthEdge),
      tsrIsMoving(best.packed, pixel)));
}
`,Es=`@group(0) @binding(0) var sceneTemporal: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;

fn tsrDilateSample(p: vec2<i32>, origin: vec2<i32>) -> vec4<f32> {
  return loadSceneTemporal(clamp(p, vec2<i32>(0), vec2<i32>(textureDimensions(sceneTemporal)) - 1));
}
fn tsrDilateZSample(p: vec2<i32>, origin: vec2<i32>) -> f32 {
  return tsrDeviceZ(tsrDilateSample(p, origin));
}

@fragment
fn tsr_dilate_fragment(@builtin(position) position: vec4<f32>) -> TsrDilateResult {
  return tsrDilate(vec2<i32>(position.xy), vec2<i32>(0));
}
`,Ds=`@group(0) @binding(0) var tsrScene: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;
@group(0) @binding(3) var flickerLumaOutput: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn tsr_flicker_luma(@builtin(global_invocation_id) id: vec3<u32>) {
  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let p = vec2<i32>(id.xy);
  let exposure = tsrExposure(params.flicker.z);
  textureStore(flickerLumaOutput, p, vec4<f32>(tsrFlickerLuma(textureLoad(tsrScene, p, 0).rgb * exposure), 0.0, 0.0, 0.0));
}
`,Os=`@group(0) @binding(0) var tsrScene: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;

@fragment
fn tsr_flicker_luma_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  let exposure = tsrExposure(params.flicker.z);
  return vec4<f32>(tsrFlickerLuma(textureLoad(tsrScene, vec2<i32>(position.xy), 0).rgb * exposure), 0.0, 0.0, 0.0);
}
`,X=`                                                                              
@vertex
fn tsr_fullscreen(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let x = f32((index << 1u) & 2u);
  let y = f32(index & 2u);
  return vec4<f32>(x*2.0-1.0, 1.0-y*2.0, 0.0, 1.0);
}
`,ks=`                                                                                              
                                                                                             
@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrClampedInput: texture_2d<f32>;
@group(0) @binding(2) var tsrClampedHistory: texture_2d<f32>;
@group(0) @binding(3) var tsrMoireError: texture_2d<f32>;
@group(0) @binding(4) var linearSampler: sampler;
@group(0) @binding(5) var<uniform> params: TsrParams;
@group(0) @binding(6) var rawEnergy: texture_storage_2d<rgba16float, write>;
@group(0) @binding(7) var rawDelta: texture_storage_2d<rgba16float, write>;

var<workgroup> rmTileA: array<vec2<u32>, 400>;
var<workgroup> rmTileB: array<vec2<u32>, 400>;
var<workgroup> rmTileD: array<u32, 400>;

fn rmPack3(v: vec3<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(vec2<f32>(v.z, 0.0)));
}
fn rmUnpack3(p: vec2<u32>) -> vec3<f32> {
  return vec3<f32>(unpack2x16float(p.x), unpack2x16float(p.y).x);
}
fn rmPack111110(v: vec3<f32>) -> u32 {
  let c = clamp(v, vec3<f32>(0.0), vec3<f32>(1.0));
  return u32(round(c.x * 2047.0)) | (u32(round(c.y * 2047.0)) << 11u) | (u32(round(c.z * 1023.0)) << 22u);
}
fn rmUnpack111110(p: u32) -> vec3<f32> {
  return vec3<f32>(
    f32(p & 2047u) * (1.0 / 2047.0),
    f32((p >> 11u) & 2047u) * (1.0 / 2047.0),
    f32(p >> 22u) * (1.0 / 1023.0),
  );
}
fn rmDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn rmRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}

struct RmStep1Core {
  blur: vec2<u32>,
  tv: vec2<u32>,
  filtHist: vec3<f32>,
  boxSize: vec3<f32>,
};
struct RmPair {
  blur: vec2<u32>,
  tv: vec2<u32>,
};

fn rmStep1Core(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> RmStep1Core {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

            
  var j = u32(y0 + x0); var c = rmUnpack3(rmTileA[j]);
  var cLo = c; var cHi = c; var sumC = c; var cornerC = c;
  var cornerH = rmUnpack3(rmTileB[j]); var sumD = rmUnpack111110(rmTileD[j]);
  j = u32(y0 + x2); c = rmUnpack3(rmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += rmUnpack3(rmTileB[j]); sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y2 + x0); c = rmUnpack3(rmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += rmUnpack3(rmTileB[j]); sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y2 + x2); c = rmUnpack3(rmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += rmUnpack3(rmTileB[j]); sumD += rmUnpack111110(rmTileD[j]);

          
  j = u32(y0 + x1); c = rmUnpack3(rmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; var edgeC = c;
  var edgeH = rmUnpack3(rmTileB[j]); sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y1 + x0); c = rmUnpack3(rmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += rmUnpack3(rmTileB[j]); sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y1 + x2); c = rmUnpack3(rmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += rmUnpack3(rmTileB[j]); sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y2 + x1); c = rmUnpack3(rmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += rmUnpack3(rmTileB[j]); sumD += rmUnpack111110(rmTileD[j]);

           
  j = u32(y1 + x1);
  let c11 = rmUnpack3(rmTileA[j]);
  let h11 = rmUnpack3(rmTileB[j]);
  let d11 = rmUnpack111110(rmTileD[j]);
  cLo = min(cLo, c11); cHi = max(cHi, c11); sumC += c11; sumD += d11;

  let blur = cornerC * 0.0625 + edgeC * 0.125 + c11 * 0.25;
  let filtHist = cornerH * 0.0625 + edgeH * 0.125 + h11 * 0.25;
  let tv = min(abs(1.125 * d11 - 0.125 * sumD), abs(1.125 * c11 - 0.125 * sumC));
  return RmStep1Core(rmPack3(blur), rmPack3(tv), filtHist, cHi - cLo);
}

fn rmStep1Border(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> RmPair {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var j = u32(y0 + x0); var c = rmUnpack3(rmTileA[j]);
  var sumC = c; var cornerC = c; var sumD = rmUnpack111110(rmTileD[j]);
  j = u32(y0 + x2); c = rmUnpack3(rmTileA[j]); sumC += c; cornerC += c; sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y2 + x0); c = rmUnpack3(rmTileA[j]); sumC += c; cornerC += c; sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y2 + x2); c = rmUnpack3(rmTileA[j]); sumC += c; cornerC += c; sumD += rmUnpack111110(rmTileD[j]);

  j = u32(y0 + x1); c = rmUnpack3(rmTileA[j]); sumC += c; var edgeC = c; sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y1 + x0); c = rmUnpack3(rmTileA[j]); sumC += c; edgeC += c; sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y1 + x2); c = rmUnpack3(rmTileA[j]); sumC += c; edgeC += c; sumD += rmUnpack111110(rmTileD[j]);
  j = u32(y2 + x1); c = rmUnpack3(rmTileA[j]); sumC += c; edgeC += c; sumD += rmUnpack111110(rmTileD[j]);

  j = u32(y1 + x1);
  let c11 = rmUnpack3(rmTileA[j]); let d11 = rmUnpack111110(rmTileD[j]);
  sumC += c11; sumD += d11;
  let blur = cornerC * 0.0625 + edgeC * 0.125 + c11 * 0.25;
  let tv = min(abs(1.125 * d11 - 0.125 * sumD), abs(1.125 * c11 - 0.125 * sumC));
  return RmPair(rmPack3(blur), rmPack3(tv));
}

@compute @workgroup_size(16, 16)
fn tsr_measure(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let tileOrigin = vec2<i32>(group.xy * 16u) - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  let p0 = tileOrigin + rmDivMod20(lane);
  let c0 = tsrLoadIn(tsrClampedInput, p0).rgb;
  let h0 = tsrLoadIn(tsrClampedHistory, p0).rgb;
  let own0 = tsrSmcs(tsrLoadIn(tsrInput, p0).rgb);
  rmTileA[lane] = rmPack3(c0);
  rmTileB[lane] = rmPack3(h0);
  rmTileD[lane] = rmPack111110(abs(own0 - c0));
  if (lane < 144u) {
    let n1 = lane + 256u;
    let p1 = tileOrigin + rmDivMod20(n1);
    let c1 = tsrLoadIn(tsrClampedInput, p1).rgb;
    let h1 = tsrLoadIn(tsrClampedHistory, p1).rgb;
    let own1 = tsrSmcs(tsrLoadIn(tsrInput, p1).rgb);
    rmTileA[n1] = rmPack3(c1);
    rmTileB[n1] = rmPack3(h1);
    rmTileD[n1] = rmPack111110(abs(own1 - c1));
  }
  workgroupBarrier();

  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;
  let cIdx = u32(cy * 20 + cx);
  let core = rmStep1Core(cx, cy, minL, maxL);
  var border = RmPair(vec2<u32>(0u), vec2<u32>(0u));
  var bPos = vec2<i32>(0);
  if (lane < 68u) {
    bPos = rmRing18(lane);
    border = rmStep1Border(bPos.x, bPos.y, minL, maxL);
  }
  workgroupBarrier();
  rmTileA[cIdx] = core.blur; rmTileB[cIdx] = core.tv;
  if (lane < 68u) {
    let bi = u32(bPos.y * 20 + bPos.x);
    rmTileA[bi] = border.blur; rmTileB[bi] = border.tv;
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let error = vec3<f32>(TSR_QUANTIZATION_ERROR);
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);

            
  var j = u32(y0 + x0); var b = rmUnpack3(rmTileA[j]);
  var boxLow = b; var boxHigh = b; var cornerT = rmUnpack3(rmTileB[j]);
  j = u32(y0 + x2); b = rmUnpack3(rmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); cornerT += rmUnpack3(rmTileB[j]);
  j = u32(y2 + x0); b = rmUnpack3(rmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); cornerT += rmUnpack3(rmTileB[j]);
  j = u32(y2 + x2); b = rmUnpack3(rmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); cornerT += rmUnpack3(rmTileB[j]);

          
  j = u32(y0 + x1); b = rmUnpack3(rmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); var edgeT = rmUnpack3(rmTileB[j]);
  j = u32(y1 + x0); b = rmUnpack3(rmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); edgeT += rmUnpack3(rmTileB[j]);
  j = u32(y1 + x2); b = rmUnpack3(rmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); edgeT += rmUnpack3(rmTileB[j]);
  j = u32(y2 + x1); b = rmUnpack3(rmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); edgeT += rmUnpack3(rmTileB[j]);

           
  j = u32(y1 + x1);
  let filteredInput = rmUnpack3(rmTileA[j]);
  boxLow = min(boxLow, filteredInput); boxHigh = max(boxHigh, filteredInput);
  let variation = cornerT * 0.0625 + edgeT * 0.125 + rmUnpack3(rmTileB[j]) * 0.25;

  let pixel = vec2<i32>(id.xy);
  let inputBoxSize = core.boxSize;
  var clampError = max(error, variation);
  clampError = max(clampError, inputBoxSize * (TSR_FILTERING_WEIGHT * 0.25));
  clampError = clampError + error;
  boxLow = boxLow - clampError;
  boxHigh = boxHigh + clampError;
  let moireError = tsrLoadIn(tsrMoireError, pixel).r;
  let moireSize = vec3<f32>(TSR_MOIRE_LUMA_TO_CHANNEL * moireError);
  let filteredHistory = core.filtHist;
  let clampedFiltered = tsrFastClamp(
    filteredHistory,
    min(boxLow, boxHigh - moireSize),
    max(boxHigh, boxLow + moireSize),
  );
  let clampedEnergy = abs(clampedFiltered - filteredHistory);
  let energySum = clampedEnergy.x + clampedEnergy.y + clampedEnergy.z;
  let energyAmount = select(vec3<f32>(0.0), clampedEnergy / energySum, energySum > 0.0);
  var boxSize = inputBoxSize * TSR_FILTERING_WEIGHT + error * (2.0 * TSR_FILTERING_WEIGHT);
  boxSize = max(boxSize, energyAmount * (TSR_FILTERING_WEIGHT * 3.0 * moireError));
  let delta = max(abs(filteredInput - filteredHistory), boxSize);
  let factor = saturate(vec3<f32>(1.0) - clampedEnergy / delta);
  textureStore(rawEnergy, pixel, vec4<f32>(clampedEnergy, tsrMin3(factor)));
  textureStore(rawDelta, pixel, vec4<f32>(delta, 1.0));
}
`,As=`@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrClampedInput: texture_2d<f32>;
@group(0) @binding(2) var tsrClampedHistory: texture_2d<f32>;
@group(0) @binding(3) var tsrMoireError: texture_2d<f32>;
@group(0) @binding(4) var linearSampler: sampler;
@group(0) @binding(5) var<uniform> params: TsrParams;

@fragment
fn tsr_measure_fragment(@builtin(position) position: vec4<f32>) -> TsrMeasureResult {
  let p = vec2<i32>(position.xy);
  return tsrMeasure(tsrInput, tsrClampedInput, tsrClampedHistory, tsrLoadIn(tsrMoireError, p).r, p);
}
`,js=`                                                                                         
                                                                                                    
                                                                                                   
                                                                                                    
@group(0) @binding(0) var moireOpaqueTex: texture_2d<f32>;
@group(0) @binding(1) var moirePreviousTex: texture_2d<f32>;
@group(0) @binding(2) var moireSceneTex: texture_2d<f32>;
@group(0) @binding(3) var moireGuideTex: texture_2d<f32>;
@group(0) @binding(4) var moireEdgeTex: texture_2d<f32>;
@group(0) @binding(5) var linearSampler: sampler;
@group(0) @binding(6) var<uniform> params: TsrParams;
@group(0) @binding(7) var moireHistoryOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(8) var moireErrorOutput: texture_storage_2d<rgba16float, write>;

var<workgroup> moireA: array<u32, 1024>;
var<workgroup> moireB: array<u32, 1024>;
var<workgroup> moireC: array<u32, 1024>;

fn tsrMoirePack(a: f32, b: f32) -> u32 { return pack2x16float(vec2<f32>(a, b)); }
fn tsrMoireUnpack(v: u32) -> vec2<f32> { return unpack2x16float(v); }
fn tsrMoireMedian3(a: vec2<f32>, b: vec2<f32>, c: vec2<f32>) -> vec2<f32> {
  return max(min(a, b), min(max(a, b), c));
}
fn tsrMoireDivMod(n: u32, width: u32, mul: u32) -> vec2<i32> {
  let y = (n * mul) >> 16u;
  return vec2<i32>(i32(n - y * width), i32(y));
}

fn tsrMoireStep1Pixel(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> u32 {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 32;
  let y1 = clamp(ly, minL.y, maxL.y) * 32;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 32;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var v = tsrMoireUnpack(moireA[u32(y0 + x0)]);
  var lo = v; var hi = v;
  v = tsrMoireUnpack(moireA[u32(y0 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireA[u32(y0 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireA[u32(y1 + x0)]); lo = min(lo, v); hi = max(hi, v);
  let c = tsrMoireUnpack(moireA[u32(y1 + x1)]); lo = min(lo, c); hi = max(hi, c);
  v = tsrMoireUnpack(moireA[u32(y1 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireA[u32(y2 + x0)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireA[u32(y2 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireA[u32(y2 + x2)]); lo = min(lo, v); hi = max(hi, v);
  return tsrMoirePack(min(max(c.y, lo.x), hi.x), min(max(c.x, lo.y), hi.y));
}

fn tsrMoireStep2Pixel(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> u32 {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 32;
  let y1 = clamp(ly, minL.y, maxL.y) * 32;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 32;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var v = tsrMoireUnpack(moireB[u32(y0 + x0)]);
  var lo = v; var hi = v;
  v = tsrMoireUnpack(moireB[u32(y0 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireB[u32(y0 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireB[u32(y1 + x0)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireB[u32(y1 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireB[u32(y1 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireB[u32(y2 + x0)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireB[u32(y2 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = tsrMoireUnpack(moireB[u32(y2 + x2)]); lo = min(lo, v); hi = max(hi, v);
  let center = tsrMoireUnpack(moireA[u32(y1 + x1)]);
  return tsrMoirePack(min(max(center.x, lo.x), hi.x), min(max(center.y, lo.y), hi.y));
}

fn tsrMoireStep3Pixel(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> u32 {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 32;
  let y1 = clamp(ly, minL.y, maxL.y) * 32;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 32;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

                
  var j = u32(y0 + x0); var c = tsrMoireUnpack(moireC[j]).x;
  var cornerC = c; var sumC = c; var sumD = abs(tsrMoireUnpack(moireA[j]).x - c);
  j = u32(y0 + x2); c = tsrMoireUnpack(moireC[j]).x;
  cornerC += c; sumC += c; sumD += abs(tsrMoireUnpack(moireA[j]).x - c);
  j = u32(y2 + x0); c = tsrMoireUnpack(moireC[j]).x;
  cornerC += c; sumC += c; sumD += abs(tsrMoireUnpack(moireA[j]).x - c);
  j = u32(y2 + x2); c = tsrMoireUnpack(moireC[j]).x;
  cornerC += c; sumC += c; sumD += abs(tsrMoireUnpack(moireA[j]).x - c);

              
  j = u32(y0 + x1); c = tsrMoireUnpack(moireC[j]).x;
  var edgeC = c; sumC += c; sumD += abs(tsrMoireUnpack(moireA[j]).x - c);
  j = u32(y1 + x0); c = tsrMoireUnpack(moireC[j]).x;
  edgeC += c; sumC += c; sumD += abs(tsrMoireUnpack(moireA[j]).x - c);
  j = u32(y1 + x2); c = tsrMoireUnpack(moireC[j]).x;
  edgeC += c; sumC += c; sumD += abs(tsrMoireUnpack(moireA[j]).x - c);
  j = u32(y2 + x1); c = tsrMoireUnpack(moireC[j]).x;
  edgeC += c; sumC += c; sumD += abs(tsrMoireUnpack(moireA[j]).x - c);

               
  j = u32(y1 + x1);
  let c11 = tsrMoireUnpack(moireC[j]).x;
  let d11 = abs(tsrMoireUnpack(moireA[j]).x - c11);
  sumC += c11; sumD += d11;

  let blur = cornerC * 0.0625 + edgeC * 0.125 + c11 * 0.25;
  let tv = min(abs(1.125 * d11 - 0.125 * sumD), abs(1.125 * c11 - 0.125 * sumC));
  return tsrMoirePack(blur, tv);
}

struct TsrMoireStep4Out {
  raw: u32,
  dm: u32,
};

fn tsrMoireStep4Pixel(
  lx: i32,
  ly: i32,
  tileOrigin: vec2<i32>,
  minL: vec2<i32>,
  maxL: vec2<i32>,
  exposure: f32,
) -> TsrMoireStep4Out {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 32;
  let y1 = clamp(ly, minL.y, maxL.y) * 32;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 32;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

            
  var j = u32(y0 + x0); var bt = tsrMoireUnpack(moireB[j]); var ch = tsrMoireUnpack(moireC[j]);
  var boxLow = bt.x; var boxHigh = bt.x; var c2Low = ch.x; var c2High = ch.x;
  var cornerV = bt.y; var cornerH = ch.y;
  j = u32(y0 + x2); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  cornerV += bt.y; cornerH += ch.y;
  j = u32(y2 + x0); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  cornerV += bt.y; cornerH += ch.y;
  j = u32(y2 + x2); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  cornerV += bt.y; cornerH += ch.y;

          
  j = u32(y0 + x1); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  var edgeV = bt.y; var edgeH = ch.y;
  j = u32(y1 + x0); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  edgeV += bt.y; edgeH += ch.y;
  j = u32(y1 + x2); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  edgeV += bt.y; edgeH += ch.y;
  j = u32(y2 + x1); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  edgeV += bt.y; edgeH += ch.y;

           
  j = u32(y1 + x1); bt = tsrMoireUnpack(moireB[j]); ch = tsrMoireUnpack(moireC[j]);
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, ch.x); c2High = max(c2High, ch.x);
  let variation = cornerV * 0.0625 + edgeV * 0.125 + bt.y * 0.25;
  let filteredHistory = cornerH * 0.0625 + edgeH * 0.125 + ch.y * 0.25;

  let filteredInput = bt.x;
  let inputBoxSize = c2High - c2Low;
  var clampError = max(TSR_QUANTIZATION_ERROR, variation);
  clampError = max(clampError, inputBoxSize * (TSR_FILTERING_WEIGHT * 0.25));
  clampError = clampError + TSR_QUANTIZATION_ERROR;
  boxLow = boxLow - clampError;
  boxHigh = boxHigh + clampError;
  let boxSize = inputBoxSize * TSR_FILTERING_WEIGHT + TSR_QUANTIZATION_ERROR * (2.0 * TSR_FILTERING_WEIGHT);
  let clampedHistory = min(max(filteredHistory, boxLow), boxHigh);
  let delta = max(abs(filteredInput - filteredHistory), boxSize);
  let energy = abs(clampedHistory - filteredHistory);
  var modification = 0.0;
  if (lx >= 5 && lx <= 26 && ly >= 5 && ly <= 26) {
    let own = tsrMoireUnpack(moireA[j]).x;
    let sceneGcs = tsrLinearToGcs(tsrLoadIn(moireSceneTex, tileOrigin + vec2<i32>(lx, ly)).rgb * exposure);
    let sceneLuma = dot(sceneGcs * sceneGcs, vec3<f32>(1.0 / 3.0));
    modification = max(abs(own - sceneLuma) - TSR_MOIRE_LUMA_ENCODING_ERROR, 0.0);
  }
  return TsrMoireStep4Out(
    tsrMoirePack(energy, saturate(1.0 - max(energy, 0.0) / delta)),
    tsrMoirePack(delta, modification),
  );
}

fn tsrMoireStep5aPixel(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> u32 {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 32;
  let y1 = clamp(ly, minL.y, maxL.y) * 32;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 32;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = tsrMoireUnpack(moireC[u32(y0 + x0)]);
  var b = tsrMoireUnpack(moireC[u32(y1 + x0)]);
  var c = tsrMoireUnpack(moireC[u32(y2 + x0)]);
  var lows = min(a, min(b, c));
  var highs = max(a, max(b, c));
  let mid0 = tsrMoireMedian3(a, b, c);

  a = tsrMoireUnpack(moireC[u32(y0 + x1)]);
  b = tsrMoireUnpack(moireC[u32(y1 + x1)]);
  c = tsrMoireUnpack(moireC[u32(y2 + x1)]);
  lows = max(lows, min(a, min(b, c)));
  highs = min(highs, max(a, max(b, c)));
  let mid1 = tsrMoireMedian3(a, b, c);

  a = tsrMoireUnpack(moireC[u32(y0 + x2)]);
  b = tsrMoireUnpack(moireC[u32(y1 + x2)]);
  c = tsrMoireUnpack(moireC[u32(y2 + x2)]);
  lows = max(lows, min(a, min(b, c)));
  highs = min(highs, max(a, max(b, c)));
  let mid2 = tsrMoireMedian3(a, b, c);
  let med = tsrMoireMedian3(lows, tsrMoireMedian3(mid0, mid1, mid2), highs);
  return tsrMoirePack(med.x, med.y);
}

struct TsrMoireStep5bOut {
  upd: u32,
  own: u32,
};

fn tsrMoireStep5bPixel(
  lx: i32,
  ly: i32,
  tileOrigin: vec2<i32>,
  minL: vec2<i32>,
  maxL: vec2<i32>,
) -> TsrMoireStep5bOut {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 32;
  let y1 = clamp(ly, minL.y, maxL.y) * 32;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 32;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

            
  var j = u32(y0 + x0); var m = tsrMoireUnpack(moireC[j]);
  var energy = m.x; var clampBlend = m.y; var cornerM = tsrMoireUnpack(moireB[j]).y;
  j = u32(y0 + x2); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y); cornerM += tsrMoireUnpack(moireB[j]).y;
  j = u32(y2 + x0); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y); cornerM += tsrMoireUnpack(moireB[j]).y;
  j = u32(y2 + x2); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y); cornerM += tsrMoireUnpack(moireB[j]).y;

          
  j = u32(y0 + x1); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y); var edgeM = tsrMoireUnpack(moireB[j]).y;
  j = u32(y1 + x0); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y); edgeM += tsrMoireUnpack(moireB[j]).y;
  j = u32(y1 + x2); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y); edgeM += tsrMoireUnpack(moireB[j]).y;
  j = u32(y2 + x1); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y); edgeM += tsrMoireUnpack(moireB[j]).y;

           
  j = u32(y1 + x1); m = tsrMoireUnpack(moireC[j]);
  energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  let centerB = tsrMoireUnpack(moireB[j]);
  let filteredModification = cornerM * 0.0625 + edgeM * 0.125 + centerB.y * 0.25;

  let delta = centerB.x;
  let blendFinal = saturate(1.0 - max(energy, 0.0) / delta);
  let input = tsrMoireUnpack(moireA[j]).x;
  let l = tsrMoireUnpack(moireA[u32(y1 + x0)]).x;
  let r = tsrMoireUnpack(moireA[u32(y1 + x2)]).x;
  let t = tsrMoireUnpack(moireA[u32(y0 + x1)]).x;
  let d = tsrMoireUnpack(moireA[u32(y2 + x1)]).x;
  let low = min(input, min(min(l, r), min(t, d)));
  let high = max(input, max(max(l, r), max(t, d)));
  let previous = tsrLoadIn(moirePreviousTex, tileOrigin + vec2<i32>(lx, ly));
  let previousLuma = previous.x * previous.x;
  let finalPrevious = mix(min(max(previousLuma, low), high), previousLuma, clampBlend);
  let finalBlend = max(1.0 - blendFinal, TSR_MOIRE_MIN_BLEND);
  let finalHistory = input * finalBlend - finalPrevious * (finalBlend - 1.0);
  let ghosting = input * TSR_MOIRE_MIN_BLEND - previousLuma * (TSR_MOIRE_MIN_BLEND - 1.0);
  let rawGradient = finalHistory - ghosting;
  let gradient = sign(rawGradient) * max(abs(rawGradient) - filteredModification, 0.0);
  let previousGradient = tsrMoireGradient(previous.y);
  let withinError = abs(gradient) < TSR_MOIRE_ENCODING_ERROR || abs(previousGradient) < TSR_MOIRE_ENCODING_ERROR;
  let isFlicker = select(1.0, 0.0,
    gradient * previousGradient > 0.0 || withinError || params.historyValid == 0u);
  return TsrMoireStep5bOut(
    tsrMoirePack(min(abs(previousGradient), abs(gradient)) * isFlicker, isFlicker),
    tsrMoirePack(gradient, sqrt(max(finalHistory, 0.0))),
  );
}

@compute @workgroup_size(16, 16)
fn tsr_moire(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let tileOrigin = vec2<i32>(group.xy * 16u) - vec2<i32>(8);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(31), vec2<i32>(params.inputSize) - 1 - tileOrigin);
  let exposure = tsrExposure(params.flicker.z);

  let p0 = tileOrigin + vec2<i32>(i32(lane & 31u), i32(lane >> 5u));
  let a0 = tsrLoadIn(moireOpaqueTex, p0).x;
  let b0 = tsrLoadIn(moirePreviousTex, p0).x;
  moireA[lane] = tsrMoirePack(a0 * a0, b0 * b0);
  let n0_1 = lane + 256u;
  let p1 = tileOrigin + vec2<i32>(i32(n0_1 & 31u), i32(n0_1 >> 5u));
  let a1 = tsrLoadIn(moireOpaqueTex, p1).x;
  let b1 = tsrLoadIn(moirePreviousTex, p1).x;
  moireA[n0_1] = tsrMoirePack(a1 * a1, b1 * b1);
  let n0_2 = lane + 512u;
  let p2 = tileOrigin + vec2<i32>(i32(n0_2 & 31u), i32(n0_2 >> 5u));
  let a2 = tsrLoadIn(moireOpaqueTex, p2).x;
  let b2 = tsrLoadIn(moirePreviousTex, p2).x;
  moireA[n0_2] = tsrMoirePack(a2 * a2, b2 * b2);
  let n0_3 = lane + 768u;
  let p3 = tileOrigin + vec2<i32>(i32(n0_3 & 31u), i32(n0_3 >> 5u));
  let a3 = tsrLoadIn(moireOpaqueTex, p3).x;
  let b3 = tsrLoadIn(moirePreviousTex, p3).x;
  moireA[n0_3] = tsrMoirePack(a3 * a3, b3 * b3);
  workgroupBarrier();

  let c1_0 = tsrMoireDivMod(lane, 30u, 2185u) + vec2<i32>(1);
  moireB[u32(c1_0.y * 32 + c1_0.x)] = tsrMoireStep1Pixel(c1_0.x, c1_0.y, minL, maxL);
  let c1_1 = tsrMoireDivMod(lane + 256u, 30u, 2185u) + vec2<i32>(1);
  moireB[u32(c1_1.y * 32 + c1_1.x)] = tsrMoireStep1Pixel(c1_1.x, c1_1.y, minL, maxL);
  let c1_2 = tsrMoireDivMod(lane + 512u, 30u, 2185u) + vec2<i32>(1);
  moireB[u32(c1_2.y * 32 + c1_2.x)] = tsrMoireStep1Pixel(c1_2.x, c1_2.y, minL, maxL);
  let n1_3 = lane + 768u;
  if (n1_3 < 900u) {
    let c1_3 = tsrMoireDivMod(n1_3, 30u, 2185u) + vec2<i32>(1);
    moireB[u32(c1_3.y * 32 + c1_3.x)] = tsrMoireStep1Pixel(c1_3.x, c1_3.y, minL, maxL);
  }
  workgroupBarrier();

  let c2_0 = tsrMoireDivMod(lane, 28u, 2341u) + vec2<i32>(2);
  moireC[u32(c2_0.y * 32 + c2_0.x)] = tsrMoireStep2Pixel(c2_0.x, c2_0.y, minL, maxL);
  let c2_1 = tsrMoireDivMod(lane + 256u, 28u, 2341u) + vec2<i32>(2);
  moireC[u32(c2_1.y * 32 + c2_1.x)] = tsrMoireStep2Pixel(c2_1.x, c2_1.y, minL, maxL);
  let c2_2 = tsrMoireDivMod(lane + 512u, 28u, 2341u) + vec2<i32>(2);
  moireC[u32(c2_2.y * 32 + c2_2.x)] = tsrMoireStep2Pixel(c2_2.x, c2_2.y, minL, maxL);
  let n2_3 = lane + 768u;
  if (n2_3 < 784u) {
    let c2_3 = tsrMoireDivMod(n2_3, 28u, 2341u) + vec2<i32>(2);
    moireC[u32(c2_3.y * 32 + c2_3.x)] = tsrMoireStep2Pixel(c2_3.x, c2_3.y, minL, maxL);
  }
  workgroupBarrier();

  let c3_0 = tsrMoireDivMod(lane, 26u, 2521u) + vec2<i32>(3);
  moireB[u32(c3_0.y * 32 + c3_0.x)] = tsrMoireStep3Pixel(c3_0.x, c3_0.y, minL, maxL);
  let c3_1 = tsrMoireDivMod(lane + 256u, 26u, 2521u) + vec2<i32>(3);
  moireB[u32(c3_1.y * 32 + c3_1.x)] = tsrMoireStep3Pixel(c3_1.x, c3_1.y, minL, maxL);
  let n3_2 = lane + 512u;
  if (n3_2 < 676u) {
    let c3_2 = tsrMoireDivMod(n3_2, 26u, 2521u) + vec2<i32>(3);
    moireB[u32(c3_2.y * 32 + c3_2.x)] = tsrMoireStep3Pixel(c3_2.x, c3_2.y, minL, maxL);
  }
  workgroupBarrier();

  let c4_0 = tsrMoireDivMod(lane, 24u, 2731u) + vec2<i32>(4);
  let r4_0 = tsrMoireStep4Pixel(c4_0.x, c4_0.y, tileOrigin, minL, maxL, exposure);
  let c4_1 = tsrMoireDivMod(lane + 256u, 24u, 2731u) + vec2<i32>(4);
  let r4_1 = tsrMoireStep4Pixel(c4_1.x, c4_1.y, tileOrigin, minL, maxL, exposure);
  let n4_2 = lane + 512u;
  var c4_2 = vec2<i32>(0);
  var r4_2 = TsrMoireStep4Out(0u, 0u);
  if (n4_2 < 576u) {
    c4_2 = tsrMoireDivMod(n4_2, 24u, 2731u) + vec2<i32>(4);
    r4_2 = tsrMoireStep4Pixel(c4_2.x, c4_2.y, tileOrigin, minL, maxL, exposure);
  }
  workgroupBarrier();
  let i4_0 = u32(c4_0.y * 32 + c4_0.x);
  moireC[i4_0] = r4_0.raw; moireB[i4_0] = r4_0.dm;
  let i4_1 = u32(c4_1.y * 32 + c4_1.x);
  moireC[i4_1] = r4_1.raw; moireB[i4_1] = r4_1.dm;
  if (n4_2 < 576u) {
    let i4_2 = u32(c4_2.y * 32 + c4_2.x);
    moireC[i4_2] = r4_2.raw; moireB[i4_2] = r4_2.dm;
  }
  workgroupBarrier();

  let c5a_0 = tsrMoireDivMod(lane, 22u, 2979u) + vec2<i32>(5);
  let r5a_0 = tsrMoireStep5aPixel(c5a_0.x, c5a_0.y, minL, maxL);
  let n5a_1 = lane + 256u;
  var c5a_1 = vec2<i32>(0);
  var r5a_1 = 0u;
  if (n5a_1 < 484u) {
    c5a_1 = tsrMoireDivMod(n5a_1, 22u, 2979u) + vec2<i32>(5);
    r5a_1 = tsrMoireStep5aPixel(c5a_1.x, c5a_1.y, minL, maxL);
  }
  workgroupBarrier();
  moireC[u32(c5a_0.y * 32 + c5a_0.x)] = r5a_0;
  if (n5a_1 < 484u) { moireC[u32(c5a_1.y * 32 + c5a_1.x)] = r5a_1; }
  workgroupBarrier();

  let c5b_0 = tsrMoireDivMod(lane, 20u, 3277u) + vec2<i32>(6);
  let r5b_0 = tsrMoireStep5bPixel(c5b_0.x, c5b_0.y, tileOrigin, minL, maxL);
  let n5b_1 = lane + 256u;
  var c5b_1 = vec2<i32>(0);
  var r5b_1 = TsrMoireStep5bOut(0u, 0u);
  if (n5b_1 < 400u) {
    c5b_1 = tsrMoireDivMod(n5b_1, 20u, 3277u) + vec2<i32>(6);
    r5b_1 = tsrMoireStep5bPixel(c5b_1.x, c5b_1.y, tileOrigin, minL, maxL);
  }
  workgroupBarrier();
  let i5b_0 = u32(c5b_0.y * 32 + c5b_0.x);
  moireA[i5b_0] = r5b_0.upd; moireC[i5b_0] = r5b_0.own;
  if (n5b_1 < 400u) {
    let i5b_1 = u32(c5b_1.y * 32 + c5b_1.x);
    moireA[i5b_1] = r5b_1.upd; moireC[i5b_1] = r5b_1.own;
  }
  workgroupBarrier();

  let lx = i32(local.x) + 8;
  let ly = i32(local.y) + 8;
  let coreIdx = u32(ly * 32 + lx);
  let ownUpd = tsrMoireUnpack(moireA[coreIdx]);
  let ownVal = tsrMoireUnpack(moireC[coreIdx]);
  let modification = tsrMoireUnpack(moireB[coreIdx]).y;
  workgroupBarrier();

  let hx0 = i32(lane & 15u) + 8;
  let hy0 = i32(lane >> 4u) + 6;
  let hRow0 = clamp(hy0, minL.y, maxL.y) * 32;
  var hm0 = tsrMoireUnpack(moireA[u32(hRow0 + clamp(hx0 - 2, minL.x, maxL.x))]);
  hm0 = max(hm0, tsrMoireUnpack(moireA[u32(hRow0 + clamp(hx0 - 1, minL.x, maxL.x))]));
  hm0 = max(hm0, tsrMoireUnpack(moireA[u32(hRow0 + clamp(hx0, minL.x, maxL.x))]));
  hm0 = max(hm0, tsrMoireUnpack(moireA[u32(hRow0 + clamp(hx0 + 1, minL.x, maxL.x))]));
  hm0 = max(hm0, tsrMoireUnpack(moireA[u32(hRow0 + clamp(hx0 + 2, minL.x, maxL.x))]));
  moireB[lane] = tsrMoirePack(hm0.x, hm0.y);
  if (lane < 64u) {
    let n6 = lane + 256u;
    let hx1 = i32(n6 & 15u) + 8;
    let hy1 = i32(n6 >> 4u) + 6;
    let hRow1 = clamp(hy1, minL.y, maxL.y) * 32;
    var hm1 = tsrMoireUnpack(moireA[u32(hRow1 + clamp(hx1 - 2, minL.x, maxL.x))]);
    hm1 = max(hm1, tsrMoireUnpack(moireA[u32(hRow1 + clamp(hx1 - 1, minL.x, maxL.x))]));
    hm1 = max(hm1, tsrMoireUnpack(moireA[u32(hRow1 + clamp(hx1, minL.x, maxL.x))]));
    hm1 = max(hm1, tsrMoireUnpack(moireA[u32(hRow1 + clamp(hx1 + 1, minL.x, maxL.x))]));
    hm1 = max(hm1, tsrMoireUnpack(moireA[u32(hRow1 + clamp(hx1 + 2, minL.x, maxL.x))]));
    moireB[n6] = tsrMoirePack(hm1.x, hm1.y);
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let pixel = vec2<i32>(id.xy);
  let vx = i32(local.x);
  let vy = i32(local.y) + 2;
  var max5 = tsrMoireUnpack(moireB[u32((vy - 2) * 16 + vx)]);
  max5 = max(max5, tsrMoireUnpack(moireB[u32((vy - 1) * 16 + vx)]));
  max5 = max(max5, tsrMoireUnpack(moireB[u32(vy * 16 + vx)]));
  max5 = max(max5, tsrMoireUnpack(moireB[u32((vy + 1) * 16 + vx)]));
  max5 = max(max5, tsrMoireUnpack(moireB[u32((vy + 2) * 16 + vx)]));

  let previous = tsrLoadIn(moirePreviousTex, pixel);
  let isStatic = 1.0 - tsrLoadIn(moireEdgeTex, pixel).a;
  let previousGradient = tsrMoireGradient(previous.y);
  let previousVariation = previous.z * (1.0 - TSR_MOIRE_MIN_BLEND) * isStatic;
  let previousCount = previous.w * TSR_MOIRE_MAX_COUNT * (1.0 - TSR_MOIRE_MIN_BLEND) * isStatic;
  var gradient = previousGradient * (TSR_MOIRE_MIN_BLEND - 1.0) * (ownUpd.y - 1.0) + ownVal.x;
  var variation = previousVariation + max5.x;
  var count = previousCount + max5.y;
  if (tsrLoadIn(moireGuideTex, pixel).a < 0.5) {
    gradient = 0.0;
    variation = 0.0;
    count = 0.0;
  }
  let quantized = floor(count * (255.0 / TSR_MOIRE_MAX_COUNT)) * (TSR_MOIRE_MAX_COUNT / 255.0);
  let inverseCount = select(0.0, 1.0 / count, count > 0.0);
  variation = variation * quantized * inverseCount;
  let fadeIn = saturate(count * params.flicker.x - 0.5);
  let error = (abs(variation * inverseCount) + count * TSR_MOIRE_ENCODING_ERROR) * fadeIn;
  textureStore(moireHistoryOutput, pixel,
    vec4<f32>(ownVal.y, gradient * (127.0 / 255.0) + 127.0 / 255.0, variation, quantized / TSR_MOIRE_MAX_COUNT));
  textureStore(moireErrorOutput, pixel, vec4<f32>(saturate(error * isStatic - modification), 0.0, 0.0, 0.0));
}
`,Ms=`                                                                                                               
                                                                                             
@group(0) @binding(0) var moireInputTex: texture_2d<f32>;
@group(0) @binding(1) var moireHistoryTex: texture_2d<f32>;
@group(0) @binding(2) var moireOpaqueTex: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<uniform> params: TsrParams;
@group(0) @binding(5) var moireFieldOutput: texture_storage_2d<rgba16float, write>;

var<workgroup> mcTileA: array<u32, 400>;
var<workgroup> mcTileB: array<u32, 400>;

fn mcDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn mcRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}
fn mcStep1(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> u32 {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);
  var v = unpack2x16float(mcTileA[u32(y0 + x0)]);
  var lo = v; var hi = v;
  v = unpack2x16float(mcTileA[u32(y0 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileA[u32(y0 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileA[u32(y1 + x0)]); lo = min(lo, v); hi = max(hi, v);
  let c = unpack2x16float(mcTileA[u32(y1 + x1)]); lo = min(lo, c); hi = max(hi, c);
  v = unpack2x16float(mcTileA[u32(y1 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileA[u32(y2 + x0)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileA[u32(y2 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileA[u32(y2 + x2)]); lo = min(lo, v); hi = max(hi, v);
  return pack2x16float(vec2<f32>(min(max(c.y, lo.x), hi.x), min(max(c.x, lo.y), hi.y)));
}

@compute @workgroup_size(16, 16)
fn tsr_moire_clamp(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let tileOrigin = vec2<i32>(group.xy * 16u) - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

                                             
  let p0 = tileOrigin + mcDivMod20(lane);
  let a0 = tsrLoadIn(moireInputTex, p0).x;
  let b0 = tsrLoadIn(moireHistoryTex, p0).x;
  mcTileA[lane] = pack2x16float(vec2<f32>(a0 * a0, b0 * b0));
  if (lane < 144u) {
    let n1 = lane + 256u;
    let p1 = tileOrigin + mcDivMod20(n1);
    let a1 = tsrLoadIn(moireInputTex, p1).x;
    let b1 = tsrLoadIn(moireHistoryTex, p1).x;
    mcTileA[n1] = pack2x16float(vec2<f32>(a1 * a1, b1 * b1));
  }
  workgroupBarrier();

                                                             
  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;
  mcTileB[u32(cy * 20 + cx)] = mcStep1(cx, cy, minL, maxL);
  if (lane < 68u) {
    let r = mcRing18(lane);
    mcTileB[u32(r.y * 20 + r.x)] = mcStep1(r.x, r.y, minL, maxL);
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
                                                        
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);
  var v = unpack2x16float(mcTileB[u32(y0 + x0)]);
  var lo = v; var hi = v;
  v = unpack2x16float(mcTileB[u32(y0 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileB[u32(y0 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileB[u32(y1 + x0)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileB[u32(y1 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileB[u32(y1 + x2)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileB[u32(y2 + x0)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileB[u32(y2 + x1)]); lo = min(lo, v); hi = max(hi, v);
  v = unpack2x16float(mcTileB[u32(y2 + x2)]); lo = min(lo, v); hi = max(hi, v);

  let own = unpack2x16float(mcTileA[u32(y1 + x1)]);
  let inputC2 = min(max(own.x, lo.x), hi.x);
  let historyC2 = min(max(own.y, lo.y), hi.y);
  let pixel = vec2<i32>(id.xy);
  let sceneGcs = tsrLinearToGcs(tsrLoadIn(moireOpaqueTex, pixel).rgb * tsrExposure(params.flicker.z));
  let sceneLuma = dot(sceneGcs * sceneGcs, vec3<f32>(1.0 / 3.0));
  let modification = max(abs(own.x - sceneLuma) - TSR_MOIRE_LUMA_ENCODING_ERROR, 0.0);
  textureStore(moireFieldOutput, pixel, vec4<f32>(inputC2, historyC2, modification, own.x));
}
`,Ns=`@group(0) @binding(0) var moireInputTex: texture_2d<f32>;
@group(0) @binding(1) var moireHistoryTex: texture_2d<f32>;
@group(0) @binding(2) var moireOpaqueTex: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<uniform> params: TsrParams;

@fragment
fn tsr_moire_clamp_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  return tsrMoireClamp(moireInputTex, moireHistoryTex, moireOpaqueTex, vec2<i32>(position.xy));
}
`,Ps=`                                                                                                  
                                                                                     
                                                                         
                                                                   
                                                                              
                                                                                
                                                                                                 
                                                                                       
const TSR_MOIRE_ENCODING_ERROR: f32 = 1.0 / 127.0;
const TSR_MOIRE_MIN_BLEND: f32 = 0.05;
const TSR_MOIRE_MAX_COUNT: f32 = 20.0;
const TSR_MOIRE_LUMA_ENCODING_ERROR: f32 = 0.5 / 255.0;

fn tsrMoireGradient(encoded: f32) -> f32 { return encoded * (255.0 / 127.0) - 1.0; }

                                                                               
                                                                                                
                                                                                                 
                                                                                        
fn tsrMoireSquared(tex: texture_2d<f32>, p: vec2<i32>) -> f32 {
  let g = tsrLoadIn(tex, p).x;
  return g * g;
}
fn tsrMoireClamp(inputLumaTex: texture_2d<f32>, historyTex: texture_2d<f32>,
  opaqueTex: texture_2d<f32>, pixel: vec2<i32>) -> vec4<f32> {
  var inputBound = vec2<f32>(1e30, -1e30);
  var historyBound = vec2<f32>(1e30, -1e30);
  for (var qy = -1; qy <= 1; qy++) {
    for (var qx = -1; qx <= 1; qx++) {
      let q = pixel + vec2<i32>(qx, qy);
      var inputBox = vec2<f32>(1e30, -1e30);
      var historyBox = vec2<f32>(1e30, -1e30);
      for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
          let a = tsrMoireSquared(inputLumaTex, q + vec2<i32>(x, y));
          let b = tsrMoireSquared(historyTex, q + vec2<i32>(x, y));
          inputBox = vec2<f32>(min(inputBox.x, a), max(inputBox.y, a));
          historyBox = vec2<f32>(min(historyBox.x, b), max(historyBox.y, b));
        }
      }
      let boundary = min(max(tsrMoireSquared(historyTex, q), inputBox.x), inputBox.y);
      inputBound = vec2<f32>(min(inputBound.x, boundary), max(inputBound.y, boundary));
      let guide = min(max(tsrMoireSquared(inputLumaTex, q), historyBox.x), historyBox.y);
      historyBound = vec2<f32>(min(historyBound.x, guide), max(historyBound.y, guide));
    }
  }
  let own = tsrMoireSquared(inputLumaTex, pixel);
  let inputC2 = min(max(own, inputBound.x), inputBound.y);
  let historyC2 = min(max(tsrMoireSquared(historyTex, pixel), historyBound.x), historyBound.y);
  let sceneGcs = tsrLinearToGcs(tsrLoadIn(opaqueTex, pixel).rgb * tsrExposure(params.flicker.z));
  let sceneLuma = dot(sceneGcs * sceneGcs, vec3<f32>(1.0 / 3.0));
  let modification = max(abs(own - sceneLuma) - TSR_MOIRE_LUMA_ENCODING_ERROR, 0.0);
  return vec4<f32>(inputC2, historyC2, modification, own);
}

                                                                               
                                                                                          
                                                                          
fn tsrMoireMeasure(fieldTex: texture_2d<f32>, pixel: vec2<i32>) -> vec4<f32> {
  var boxLow = 1e30;
  var boxHigh = -1e30;
  var c2Low = 1e30;
  var c2High = -1e30;
  var variation = 0.0;
  for (var qy = -1; qy <= 1; qy++) {
    for (var qx = -1; qx <= 1; qx++) {
      let q = pixel + vec2<i32>(qx, qy);
      var blur = 0.0;
      var sumC = 0.0;
      var sumD = 0.0;
      var centerC = 0.0;
      var centerD = 0.0;
      for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
          let field = tsrLoadIn(fieldTex, q + vec2<i32>(x, y));
          let d = abs(field.w - field.x);
          blur += field.x * tsrBlurWeight(x, y);
          sumC += field.x;
          sumD += d;
          if (x == 0 && y == 0) { centerC = field.x; centerD = d; }
        }
      }
      boxLow = min(boxLow, blur);
      boxHigh = max(boxHigh, blur);
      c2Low = min(c2Low, centerC);
      c2High = max(c2High, centerC);
      variation += min(abs(1.125 * centerD - 0.125 * sumD), abs(1.125 * centerC - 0.125 * sumC))
        * tsrBlurWeight(qx, qy);
    }
  }
  var filteredInput = 0.0;
  var filteredHistory = 0.0;
  var filteredModification = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let field = tsrLoadIn(fieldTex, pixel + vec2<i32>(x, y));
      let weight = tsrBlurWeight(x, y);
      filteredInput += field.x * weight;
      filteredHistory += field.y * weight;
      filteredModification += field.z * weight;
    }
  }
  let inputBoxSize = c2High - c2Low;
  var clampError = max(TSR_QUANTIZATION_ERROR, variation);
  clampError = max(clampError, inputBoxSize * (TSR_FILTERING_WEIGHT * 0.25));
  clampError = clampError + TSR_QUANTIZATION_ERROR;
  boxLow = boxLow - clampError;
  boxHigh = boxHigh + clampError;
  let boxSize = inputBoxSize * TSR_FILTERING_WEIGHT + TSR_QUANTIZATION_ERROR * (2.0 * TSR_FILTERING_WEIGHT);
  let clampedHistory = min(max(filteredHistory, boxLow), boxHigh);
  let delta = max(abs(filteredInput - filteredHistory), boxSize);
  let energy = abs(clampedHistory - filteredHistory);
  return vec4<f32>(energy, saturate(1.0 - max(energy, 0.0) / delta), delta, filteredModification);
}

                                                                              
                                                                                               
                                                                                  
fn tsrMoireUpdate(rawTex: texture_2d<f32>, fieldTex: texture_2d<f32>, historyTex: texture_2d<f32>,
  pixel: vec2<i32>) -> vec4<f32> {
                                                              
  var energy = 0.0;
  var clampBlend = 1.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let median = tsrMedian9(rawTex, pixel + vec2<i32>(x, y));
      energy = max(energy, median.x);
      clampBlend = min(clampBlend, median.y);
    }
  }
  let own = tsrLoadIn(rawTex, pixel);
  let blendFinal = saturate(1.0 - max(energy, 0.0) / own.z);
  let input = tsrLoadIn(fieldTex, pixel).w;
                                                                                               
  var low = input;
  var high = input;
  for (var i = 0; i < 4; i++) {
    let offset = select(select(vec2<i32>(-1, 0), vec2<i32>(1, 0), i == 1),
      select(vec2<i32>(0, -1), vec2<i32>(0, 1), i == 3), i >= 2);
    let neighbour = tsrLoadIn(fieldTex, pixel + offset).w;
    low = min(low, neighbour);
    high = max(high, neighbour);
  }
  let previous = tsrLoadIn(historyTex, pixel);
  let previousLuma = previous.x * previous.x;
  let finalPrevious = mix(min(max(previousLuma, low), high), previousLuma, clampBlend);
  let finalBlend = max(1.0 - blendFinal, TSR_MOIRE_MIN_BLEND);
  let finalHistory = input * finalBlend - finalPrevious * (finalBlend - 1.0);
  let ghosting = input * TSR_MOIRE_MIN_BLEND - previousLuma * (TSR_MOIRE_MIN_BLEND - 1.0);
                                                                                                  
  let rawGradient = finalHistory - ghosting;
  let gradient = sign(rawGradient) * max(abs(rawGradient) - own.w, 0.0);
  let previousGradient = tsrMoireGradient(previous.y);
  let withinError = abs(gradient) < TSR_MOIRE_ENCODING_ERROR || abs(previousGradient) < TSR_MOIRE_ENCODING_ERROR;
  let isFlicker = select(1.0, 0.0,
    gradient * previousGradient > 0.0 || withinError || params.historyValid == 0u);
  return vec4<f32>(min(abs(previousGradient), abs(gradient)) * isFlicker, isFlicker, gradient,
    sqrt(max(finalHistory, 0.0)));
}

                                                                              
struct TsrMoireHistoryResult {
  @location(0) history: vec4<f32>,
  @location(1) error: vec4<f32>,
};
                                                                                           
                                                                                              
                                                                                                
              
fn tsrMoireHistory(updateTex: texture_2d<f32>, fieldTex: texture_2d<f32>,
  previousTex: texture_2d<f32>, guideTex: texture_2d<f32>, edgeTex: texture_2d<f32>,
  pixel: vec2<i32>) -> TsrMoireHistoryResult {
  var variationContribution = 0.0;
  var countContribution = 0.0;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let neighbour = tsrLoadIn(updateTex, pixel + vec2<i32>(x, y));
      variationContribution = max(variationContribution, neighbour.x);
      countContribution = max(countContribution, neighbour.y);
    }
  }
  let own = tsrLoadIn(updateTex, pixel);
  let previous = tsrLoadIn(previousTex, pixel);
                                                          
  let isStatic = 1.0 - tsrLoadIn(edgeTex, pixel).a;
  let previousGradient = tsrMoireGradient(previous.y);
  let previousVariation = previous.z * (1.0 - TSR_MOIRE_MIN_BLEND) * isStatic;
  let previousCount = previous.w * TSR_MOIRE_MAX_COUNT * (1.0 - TSR_MOIRE_MIN_BLEND) * isStatic;
  var gradient = previousGradient * (TSR_MOIRE_MIN_BLEND - 1.0) * (own.y - 1.0) + own.z;
  var variation = previousVariation + variationContribution;
  var count = previousCount + countContribution;
                                                                          
  if (tsrLoadIn(guideTex, pixel).a < 0.5) {
    gradient = 0.0;
    variation = 0.0;
    count = 0.0;
  }
  let quantized = floor(count * (255.0 / TSR_MOIRE_MAX_COUNT)) * (TSR_MOIRE_MAX_COUNT / 255.0);
  let inverseCount = select(0.0, 1.0 / count, count > 0.0);
  variation = variation * quantized * inverseCount;
  let fadeIn = saturate(count * params.flicker.x - 0.5);
  let error = (abs(variation * inverseCount) + count * TSR_MOIRE_ENCODING_ERROR) * fadeIn;
  let modification = tsrLoadIn(fieldTex, pixel).z;
  return TsrMoireHistoryResult(
    vec4<f32>(own.w, gradient * (127.0 / 255.0) + 127.0 / 255.0, variation, quantized / TSR_MOIRE_MAX_COUNT),
    vec4<f32>(saturate(error * isStatic - modification), 0.0, 0.0, 0.0));
}
`,Fs=`                                                                                                      
                                                                                             
@group(0) @binding(0) var moireUpdateTex: texture_2d<f32>;
@group(0) @binding(1) var moireFieldTex: texture_2d<f32>;
@group(0) @binding(2) var moirePreviousTex: texture_2d<f32>;
@group(0) @binding(3) var moireGuideTex: texture_2d<f32>;
@group(0) @binding(4) var moireEdgeTex: texture_2d<f32>;
@group(0) @binding(5) var linearSampler: sampler;
@group(0) @binding(6) var<uniform> params: TsrParams;
@group(0) @binding(7) var moireHistoryOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(8) var moireErrorOutput: texture_storage_2d<rgba16float, write>;

var<workgroup> mhTileIn: array<u32, 400>;
var<workgroup> mhTileH: array<u32, 320>;

fn mhDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}

@compute @workgroup_size(16, 16)
fn tsr_moire_history(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let tileOrigin = vec2<i32>(group.xy * 16u) - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  mhTileIn[lane] = pack2x16float(tsrLoadIn(moireUpdateTex, tileOrigin + mhDivMod20(lane)).xy);
  if (lane < 144u) {
    let n1 = lane + 256u;
    mhTileIn[n1] = pack2x16float(tsrLoadIn(moireUpdateTex, tileOrigin + mhDivMod20(n1)).xy);
  }
  workgroupBarrier();

                                                                                          
  let hx0 = i32(lane & 15u) + 2;
  let hy0 = i32(lane >> 4u);
  let row0 = clamp(hy0, minL.y, maxL.y) * 20;
  var hm0 = unpack2x16float(mhTileIn[u32(row0 + clamp(hx0 - 2, minL.x, maxL.x))]);
  hm0 = max(hm0, unpack2x16float(mhTileIn[u32(row0 + clamp(hx0 - 1, minL.x, maxL.x))]));
  hm0 = max(hm0, unpack2x16float(mhTileIn[u32(row0 + clamp(hx0, minL.x, maxL.x))]));
  hm0 = max(hm0, unpack2x16float(mhTileIn[u32(row0 + clamp(hx0 + 1, minL.x, maxL.x))]));
  hm0 = max(hm0, unpack2x16float(mhTileIn[u32(row0 + clamp(hx0 + 2, minL.x, maxL.x))]));
  mhTileH[lane] = pack2x16float(hm0);
  if (lane < 64u) {
    let n1 = lane + 256u;
    let hx1 = i32(n1 & 15u) + 2;
    let hy1 = i32(n1 >> 4u);
    let row1 = clamp(hy1, minL.y, maxL.y) * 20;
    var hm1 = unpack2x16float(mhTileIn[u32(row1 + clamp(hx1 - 2, minL.x, maxL.x))]);
    hm1 = max(hm1, unpack2x16float(mhTileIn[u32(row1 + clamp(hx1 - 1, minL.x, maxL.x))]));
    hm1 = max(hm1, unpack2x16float(mhTileIn[u32(row1 + clamp(hx1, minL.x, maxL.x))]));
    hm1 = max(hm1, unpack2x16float(mhTileIn[u32(row1 + clamp(hx1 + 1, minL.x, maxL.x))]));
    hm1 = max(hm1, unpack2x16float(mhTileIn[u32(row1 + clamp(hx1 + 2, minL.x, maxL.x))]));
    mhTileH[n1] = pack2x16float(hm1);
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let pixel = vec2<i32>(id.xy);
  let vx = i32(local.x);
  let vy = i32(local.y) + 2;
  var max5 = unpack2x16float(mhTileH[u32((vy - 2) * 16 + vx)]);
  max5 = max(max5, unpack2x16float(mhTileH[u32((vy - 1) * 16 + vx)]));
  max5 = max(max5, unpack2x16float(mhTileH[u32(vy * 16 + vx)]));
  max5 = max(max5, unpack2x16float(mhTileH[u32((vy + 1) * 16 + vx)]));
  max5 = max(max5, unpack2x16float(mhTileH[u32((vy + 2) * 16 + vx)]));

  let own = tsrLoadIn(moireUpdateTex, pixel);
  let previous = tsrLoadIn(moirePreviousTex, pixel);
  let isStatic = 1.0 - tsrLoadIn(moireEdgeTex, pixel).a;
  let previousGradient = tsrMoireGradient(previous.y);
  let previousVariation = previous.z * (1.0 - TSR_MOIRE_MIN_BLEND) * isStatic;
  let previousCount = previous.w * TSR_MOIRE_MAX_COUNT * (1.0 - TSR_MOIRE_MIN_BLEND) * isStatic;
  var gradient = previousGradient * (TSR_MOIRE_MIN_BLEND - 1.0) * (own.y - 1.0) + own.z;
  var variation = previousVariation + max5.x;
  var count = previousCount + max5.y;
  if (tsrLoadIn(moireGuideTex, pixel).a < 0.5) {
    gradient = 0.0;
    variation = 0.0;
    count = 0.0;
  }
  let quantized = floor(count * (255.0 / TSR_MOIRE_MAX_COUNT)) * (TSR_MOIRE_MAX_COUNT / 255.0);
  let inverseCount = select(0.0, 1.0 / count, count > 0.0);
  variation = variation * quantized * inverseCount;
  let fadeIn = saturate(count * params.flicker.x - 0.5);
  let error = (abs(variation * inverseCount) + count * TSR_MOIRE_ENCODING_ERROR) * fadeIn;
  let modification = tsrLoadIn(moireFieldTex, pixel).z;
  textureStore(moireHistoryOutput, pixel,
    vec4<f32>(own.w, gradient * (127.0 / 255.0) + 127.0 / 255.0, variation, quantized / TSR_MOIRE_MAX_COUNT));
  textureStore(moireErrorOutput, pixel, vec4<f32>(saturate(error * isStatic - modification), 0.0, 0.0, 0.0));
}
`,Is=`@group(0) @binding(0) var moireUpdateTex: texture_2d<f32>;
@group(0) @binding(1) var moireFieldTex: texture_2d<f32>;
@group(0) @binding(2) var moirePreviousTex: texture_2d<f32>;
@group(0) @binding(3) var moireGuideTex: texture_2d<f32>;
@group(0) @binding(4) var moireEdgeTex: texture_2d<f32>;
@group(0) @binding(5) var linearSampler: sampler;
@group(0) @binding(6) var<uniform> params: TsrParams;

@fragment
fn tsr_moire_history_fragment(@builtin(position) position: vec4<f32>) -> TsrMoireHistoryResult {
  return tsrMoireHistory(moireUpdateTex, moireFieldTex, moirePreviousTex, moireGuideTex, moireEdgeTex,
    vec2<i32>(position.xy));
}
`,Ls=`                                                                                                       
                                                                                             
@group(0) @binding(0) var moireFieldTex: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;
@group(0) @binding(3) var moireRawOutput: texture_storage_2d<rgba16float, write>;

var<workgroup> mmTileC: array<u32, 400>;                              
var<workgroup> mmTileHM: array<u32, 400>;                             
var<workgroup> mmTileBT: array<u32, 400>;              

fn mmDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn mmRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}
fn mmStep1(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> u32 {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var v = unpack2x16float(mmTileC[u32(y0 + x0)]);
  var cornerC = v.x; var sumC = v.x; var sumD = v.y;
  v = unpack2x16float(mmTileC[u32(y0 + x2)]); cornerC += v.x; sumC += v.x; sumD += v.y;
  v = unpack2x16float(mmTileC[u32(y2 + x0)]); cornerC += v.x; sumC += v.x; sumD += v.y;
  v = unpack2x16float(mmTileC[u32(y2 + x2)]); cornerC += v.x; sumC += v.x; sumD += v.y;

  v = unpack2x16float(mmTileC[u32(y0 + x1)]); var edgeC = v.x; sumC += v.x; sumD += v.y;
  v = unpack2x16float(mmTileC[u32(y1 + x0)]); edgeC += v.x; sumC += v.x; sumD += v.y;
  v = unpack2x16float(mmTileC[u32(y1 + x2)]); edgeC += v.x; sumC += v.x; sumD += v.y;
  v = unpack2x16float(mmTileC[u32(y2 + x1)]); edgeC += v.x; sumC += v.x; sumD += v.y;

  let c11 = unpack2x16float(mmTileC[u32(y1 + x1)]);
  sumC += c11.x; sumD += c11.y;
  let blur = cornerC * 0.0625 + edgeC * 0.125 + c11.x * 0.25;
  let tv = min(abs(1.125 * c11.y - 0.125 * sumD), abs(1.125 * c11.x - 0.125 * sumC));
  return pack2x16float(vec2<f32>(blur, tv));
}

@compute @workgroup_size(16, 16)
fn tsr_moire_measure(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let tileOrigin = vec2<i32>(group.xy * 16u) - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  let f0 = tsrLoadIn(moireFieldTex, tileOrigin + mmDivMod20(lane));
  mmTileC[lane] = pack2x16float(vec2<f32>(f0.x, abs(f0.w - f0.x)));
  mmTileHM[lane] = pack2x16float(vec2<f32>(f0.y, f0.z));
  if (lane < 144u) {
    let n1 = lane + 256u;
    let f1 = tsrLoadIn(moireFieldTex, tileOrigin + mmDivMod20(n1));
    mmTileC[n1] = pack2x16float(vec2<f32>(f1.x, abs(f1.w - f1.x)));
    mmTileHM[n1] = pack2x16float(vec2<f32>(f1.y, f1.z));
  }
  workgroupBarrier();

                                                       
  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;
  mmTileBT[u32(cy * 20 + cx)] = mmStep1(cx, cy, minL, maxL);
  if (lane < 68u) {
    let r = mmRing18(lane);
    mmTileBT[u32(r.y * 20 + r.x)] = mmStep1(r.x, r.y, minL, maxL);
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
                                                        
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);

            
  var j = u32(y0 + x0); var bt = unpack2x16float(mmTileBT[j]); var hm = unpack2x16float(mmTileHM[j]); var c2 = unpack2x16float(mmTileC[j]).x;
  var boxLow = bt.x; var boxHigh = bt.x; var c2Low = c2; var c2High = c2;
  var cornerV = bt.y; var cornerHM = hm;
  j = u32(y0 + x2); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2); cornerV += bt.y; cornerHM += hm;
  j = u32(y2 + x0); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2); cornerV += bt.y; cornerHM += hm;
  j = u32(y2 + x2); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2); cornerV += bt.y; cornerHM += hm;

          
  j = u32(y0 + x1); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2);
  var edgeV = bt.y; var edgeHM = hm;
  j = u32(y1 + x0); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2); edgeV += bt.y; edgeHM += hm;
  j = u32(y1 + x2); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2); edgeV += bt.y; edgeHM += hm;
  j = u32(y2 + x1); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2); edgeV += bt.y; edgeHM += hm;

           
  j = u32(y1 + x1); bt = unpack2x16float(mmTileBT[j]); hm = unpack2x16float(mmTileHM[j]); c2 = unpack2x16float(mmTileC[j]).x;
  boxLow = min(boxLow, bt.x); boxHigh = max(boxHigh, bt.x); c2Low = min(c2Low, c2); c2High = max(c2High, c2);
  let variation = cornerV * 0.0625 + edgeV * 0.125 + bt.y * 0.25;
  let filtHM = cornerHM * 0.0625 + edgeHM * 0.125 + hm * 0.25;
  let filteredInput = bt.x;
  let filteredHistory = filtHM.x;
  let filteredModification = filtHM.y;

  let inputBoxSize = c2High - c2Low;
  var clampError = max(TSR_QUANTIZATION_ERROR, variation);
  clampError = max(clampError, inputBoxSize * (TSR_FILTERING_WEIGHT * 0.25));
  clampError = clampError + TSR_QUANTIZATION_ERROR;
  boxLow = boxLow - clampError;
  boxHigh = boxHigh + clampError;
  let boxSize = inputBoxSize * TSR_FILTERING_WEIGHT + TSR_QUANTIZATION_ERROR * (2.0 * TSR_FILTERING_WEIGHT);
  let clampedHistory = min(max(filteredHistory, boxLow), boxHigh);
  let delta = max(abs(filteredInput - filteredHistory), boxSize);
  let energy = abs(clampedHistory - filteredHistory);
  textureStore(moireRawOutput, vec2<i32>(id.xy),
    vec4<f32>(energy, saturate(1.0 - max(energy, 0.0) / delta), delta, filteredModification));
}
`,Rs=`@group(0) @binding(0) var moireFieldTex: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;

@fragment
fn tsr_moire_measure_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  return tsrMoireMeasure(moireFieldTex, vec2<i32>(position.xy));
}
`,zs=`                                                                                                                   
                                                                                             
@group(0) @binding(0) var moireRawTex: texture_2d<f32>;
@group(0) @binding(1) var moireFieldTex: texture_2d<f32>;
@group(0) @binding(2) var moireHistoryTex: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<uniform> params: TsrParams;
@group(0) @binding(5) var moireUpdateOutput: texture_storage_2d<rgba16float, write>;

var<workgroup> muTileA: array<u32, 400>;
var<workgroup> muTileB: array<u32, 400>;

fn muDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn muRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}
fn muMedian3(a: vec2<f32>, b: vec2<f32>, c: vec2<f32>) -> vec2<f32> {
  return max(min(a, b), min(max(a, b), c));
}
fn muMedian3x3(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> u32 {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = unpack2x16float(muTileA[u32(y0 + x0)]);
  var b = unpack2x16float(muTileA[u32(y1 + x0)]);
  var c = unpack2x16float(muTileA[u32(y2 + x0)]);
  var lows = min(a, min(b, c)); var highs = max(a, max(b, c));
  let mid0 = muMedian3(a, b, c);

  a = unpack2x16float(muTileA[u32(y0 + x1)]);
  b = unpack2x16float(muTileA[u32(y1 + x1)]);
  c = unpack2x16float(muTileA[u32(y2 + x1)]);
  lows = max(lows, min(a, min(b, c))); highs = min(highs, max(a, max(b, c)));
  let mid1 = muMedian3(a, b, c);

  a = unpack2x16float(muTileA[u32(y0 + x2)]);
  b = unpack2x16float(muTileA[u32(y1 + x2)]);
  c = unpack2x16float(muTileA[u32(y2 + x2)]);
  lows = max(lows, min(a, min(b, c))); highs = min(highs, max(a, max(b, c)));
  let mid2 = muMedian3(a, b, c);
  return pack2x16float(muMedian3(lows, muMedian3(mid0, mid1, mid2), highs));
}

@compute @workgroup_size(16, 16)
fn tsr_moire_update(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let tileOrigin = vec2<i32>(group.xy * 16u) - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  muTileA[lane] = pack2x16float(tsrLoadIn(moireRawTex, tileOrigin + muDivMod20(lane)).xy);
  if (lane < 144u) {
    let n1 = lane + 256u;
    muTileA[n1] = pack2x16float(tsrLoadIn(moireRawTex, tileOrigin + muDivMod20(n1)).xy);
  }
  workgroupBarrier();

  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;
  muTileB[u32(cy * 20 + cx)] = muMedian3x3(cx, cy, minL, maxL);
  if (lane < 68u) {
    let r = muRing18(lane);
    muTileB[u32(r.y * 20 + r.x)] = muMedian3x3(r.x, r.y, minL, maxL);
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);

  var m = unpack2x16float(muTileB[u32(y0 + x0)]);
  var energy = m.x; var clampBlend = m.y;
  m = unpack2x16float(muTileB[u32(y0 + x1)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  m = unpack2x16float(muTileB[u32(y0 + x2)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  m = unpack2x16float(muTileB[u32(y1 + x0)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  m = unpack2x16float(muTileB[u32(y1 + x1)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  m = unpack2x16float(muTileB[u32(y1 + x2)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  m = unpack2x16float(muTileB[u32(y2 + x0)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  m = unpack2x16float(muTileB[u32(y2 + x1)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);
  m = unpack2x16float(muTileB[u32(y2 + x2)]); energy = max(energy, m.x); clampBlend = min(clampBlend, m.y);

  let pixel = vec2<i32>(id.xy);
  let own = tsrLoadIn(moireRawTex, pixel);
  let blendFinal = saturate(1.0 - max(energy, 0.0) / own.z);
  let input = tsrLoadIn(moireFieldTex, pixel).w;
  let l = tsrLoadIn(moireFieldTex, pixel + vec2<i32>(-1, 0)).w;
  let r = tsrLoadIn(moireFieldTex, pixel + vec2<i32>(1, 0)).w;
  let t = tsrLoadIn(moireFieldTex, pixel + vec2<i32>(0, -1)).w;
  let d = tsrLoadIn(moireFieldTex, pixel + vec2<i32>(0, 1)).w;
  let low = min(input, min(min(l, r), min(t, d)));
  let high = max(input, max(max(l, r), max(t, d)));
  let previous = tsrLoadIn(moireHistoryTex, pixel);
  let previousLuma = previous.x * previous.x;
  let finalPrevious = mix(min(max(previousLuma, low), high), previousLuma, clampBlend);
  let finalBlend = max(1.0 - blendFinal, TSR_MOIRE_MIN_BLEND);
  let finalHistory = input * finalBlend - finalPrevious * (finalBlend - 1.0);
  let ghosting = input * TSR_MOIRE_MIN_BLEND - previousLuma * (TSR_MOIRE_MIN_BLEND - 1.0);
  let rawGradient = finalHistory - ghosting;
  let gradient = sign(rawGradient) * max(abs(rawGradient) - own.w, 0.0);
  let previousGradient = tsrMoireGradient(previous.y);
  let withinError = abs(gradient) < TSR_MOIRE_ENCODING_ERROR || abs(previousGradient) < TSR_MOIRE_ENCODING_ERROR;
  let isFlicker = select(1.0, 0.0,
    gradient * previousGradient > 0.0 || withinError || params.historyValid == 0u);
  textureStore(moireUpdateOutput, pixel,
    vec4<f32>(min(abs(previousGradient), abs(gradient)) * isFlicker, isFlicker, gradient, sqrt(max(finalHistory, 0.0))));
}
`,Bs=`@group(0) @binding(0) var moireRawTex: texture_2d<f32>;
@group(0) @binding(1) var moireFieldTex: texture_2d<f32>;
@group(0) @binding(2) var moireHistoryTex: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<uniform> params: TsrParams;

@fragment
fn tsr_moire_update_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  return tsrMoireUpdate(moireRawTex, moireFieldTex, moireHistoryTex, vec2<i32>(position.xy));
}
`,Vs=`                                                                                           
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var opaqueGuide: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var<uniform> opaqueParams: vec4<f32>;

@compute @workgroup_size(8, 8)
fn tsr_measure_opaque(@builtin(global_invocation_id) id: vec3<u32>) {
  let size = textureDimensions(opaqueGuide);
  if (any(id.xy >= size)) { return; }
  let pixel = vec2<i32>(id.xy);
  let exposure = tsrExposure(opaqueParams.x);
  let gluma = tsrFlickerLuma(textureLoad(scene, pixel, 0).rgb * exposure);
  textureStore(opaqueGuide, pixel, vec4<f32>(gluma, 0.0, 0.0, 1.0));
}
`,Hs=`                                                                                           
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var<uniform> opaqueParams: vec4<f32>;
@fragment
fn tsr_measure_opaque_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  let exposure = tsrExposure(opaqueParams.x);
  let gluma = tsrFlickerLuma(textureLoad(scene, vec2<i32>(position.xy), 0).rgb * exposure);
  return vec4<f32>(gluma, 0.0, 0.0, 1.0);
}
`,Us=`@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var dilated: texture_2d<f32>;
@group(0) @binding(2) var previousColor: texture_2d<f32>;
@group(0) @binding(3) var previousTemporal: texture_2d<f32>;
@group(0) @binding(4) var previousMetadata: texture_2d<f32>;
@group(0) @binding(5) var decision: texture_2d<f32>;
@group(0) @binding(6) var secondary: texture_2d<f32>;
@group(0) @binding(7) var coverage: texture_2d<f32>;
@group(0) @binding(8) var spatial: texture_2d<f32>;
@group(0) @binding(9) var resurrectedColor: texture_2d<f32>;
@group(0) @binding(10) var resurrectedMetadata: texture_2d<f32>;
@group(0) @binding(11) var dilatedEdge: texture_2d<f32>;
@group(0) @binding(12) var linearSampler: sampler;
@group(0) @binding(13) var<uniform> params: TsrParams;
@group(0) @binding(14) var colorOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(15) var temporalOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(16) var metadataOutput: texture_storage_2d<rgba8unorm, write>;

                                                                                                 
                                                                                                        
var<workgroup> reconstructSceneTile: array<vec2<u32>, 169>;
var<workgroup> reconstructCoverageTile: array<vec2<u32>, 225>;
var<workgroup> reconstructCoverageRows: array<vec2<u32>, 120>;
var<workgroup> reconstructSecondaryTile: array<f32, 196>;
var<workgroup> reconstructCoverageX: array<i32, 8>;
var<workgroup> reconstructCoverageY: array<i32, 8>;
var<workgroup> coverageNeedsRows: atomic<u32>;

fn tsrPackRgba16(v: vec4<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(v.zw));
}
fn tsrUnpackRgba16(p: vec2<u32>) -> vec4<f32> {
  return vec4<f32>(unpack2x16float(p.x), unpack2x16float(p.y));
}

fn tsrCoverageGeometry(center: vec2<i32>, radius: i32, origin: vec2<i32>, column: u32) -> TsrGeometry {
  let extent = textureDimensions(coverage);
  let centerLocal = center - origin;
  var packed = tsrUnpackRgba16(reconstructCoverageTile[u32(centerLocal.y * 15 + centerLocal.x)]);
  if (packed.z >= 0.0 && packed.w >= 1.0) { return TsrGeometry(packed, false); }
  var background = packed.z < 0.0;
  var farthest = packed.z;
  for (var y = -radius; y <= radius; y++) {
    let row = clamp(center.y + y, 0, i32(extent.y) - 1) - origin.y;
    let summary = reconstructCoverageRows[u32(row) * 8u + column];
    background = background || (summary.x & 65536u) != 0u;
    farthest = max(farthest, bitcast<f32>(summary.y));
    let selected = summary.x & 65535u;
    if (selected != 65535u) {
      let candidate = tsrUnpackRgba16(reconstructCoverageTile[selected]);
      if (packed.z < 0.0 || candidate.z < packed.z) { packed = candidate; }
    }
  }
  return TsrGeometry(packed, packed.z >= 0.0 && (background || farthest - packed.z > 0.0025 + packed.z * 0.01));
}

fn tsrCachedScene(p: vec2<i32>, origin: vec2<i32>) -> vec4<f32> {
  let local = p - origin;
  return tsrUnpackRgba16(reconstructSceneTile[u32(local.y * 13 + local.x)]);
}

fn tsrSecondaryReactive(center: vec2<i32>, origin: vec2<i32>, cached: bool) -> f32 {
  var reactive = 0.0;
  let extent = vec2<i32>(textureDimensions(secondary));
  if (cached) {
    for (var y = -3; y <= 3; y++) {
      let py = clamp(center.y + y, 0, extent.y - 1) - origin.y;
      for (var x = -3; x <= 3; x++) {
        let px = clamp(center.x + x, 0, extent.x - 1) - origin.x;
        reactive = max(reactive, reconstructSecondaryTile[u32(py * 14 + px)]);
      }
    }
    return reactive;
  }
  for (var y = -3; y <= 3; y++) {
    for (var x = -3; x <= 3; x++) {
      let p = clamp(center + vec2<i32>(x, y), vec2<i32>(0), extent - 1);
      reactive = max(reactive, textureLoad(secondary, p, 0).r);
    }
  }
  return reactive;
}

@compute @workgroup_size(8, 8)
fn tsr_reconstruct(@builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_index) lane: u32) {
  let size = textureDimensions(colorOutput);
  let sizeF = vec2<f32>(size);
  let samplePixel = min(id.xy, size - vec2<u32>(1u));
  let sceneSize = textureDimensions(scene);
  let coverageSize = textureDimensions(coverage);
  let secondarySize = textureDimensions(secondary);
  let input = tsrReconstructionInput(samplePixel, size);

  let firstPixel = min(group.xy * 8u, size - vec2<u32>(1u));
  let lastPixel = min(group.xy * 8u + vec2<u32>(7u), size - vec2<u32>(1u));
  let firstUv = (vec2<f32>(firstPixel) + 0.5) / sizeF;
  let lastUv = (vec2<f32>(lastPixel) + 0.5) / sizeF;
  let firstCurUv = firstUv + params.jitter;
  let lastCurUv = lastUv + params.jitter;

  let inputOrigin = tsrPixel(firstCurUv, sceneSize) - vec2<i32>(2);
  let inputLast = tsrPixel(lastCurUv, sceneSize) + vec2<i32>(2);
  let inputFootprint = inputLast - inputOrigin + vec2<i32>(1);
  let maxScene = vec2<i32>(sceneSize) - vec2<i32>(1);
  for (var n = lane; n < u32(inputFootprint.y) * 13u; n += 64u) {
    let ny = (n * 5042u) >> 16u;
    let nx = n - ny * 13u;
    if (i32(nx) >= inputFootprint.x) { continue; }
    let p = clamp(inputOrigin + vec2<i32>(i32(nx), i32(ny)), vec2<i32>(0), maxScene);
    reconstructSceneTile[n] = tsrPackRgba16(textureLoad(scene, p, 0));
  }

  let secondaryOrigin = tsrPixel(firstUv, secondarySize) - vec2<i32>(3);
  let secondaryLast = tsrPixel(lastUv, secondarySize) + vec2<i32>(3);
  let secondaryFootprint = secondaryLast - secondaryOrigin + vec2<i32>(1);
  let useSecondaryCache = params.hasSecondary != 0u && secondaryFootprint.x <= 14 && secondaryFootprint.y <= 14;
  if (useSecondaryCache) {
    let secSize = vec2<i32>(secondarySize);
    for (var n = lane; n < u32(secondaryFootprint.y) * 14u; n += 64u) {
      let ny = (n * 4682u) >> 16u;
      let nx = n - ny * 14u;
      if (i32(nx) >= secondaryFootprint.x) { continue; }
      let p = clamp(secondaryOrigin + vec2<i32>(i32(nx), i32(ny)), vec2<i32>(0), secSize - 1);
      reconstructSecondaryTile[n] = textureLoad(secondary, p, 0).r;
    }
  }

  let ratio = vec2<f32>(coverageSize) / params.inputSize;
  let coverageRadius = min(3, i32(ceil(max(ratio.x, ratio.y))));
  var coverageOrigin = vec2<i32>(0);
  if (params.hasCoverage != 0u) {
    if (lane == 0u) { atomicStore(&coverageNeedsRows, 0u); }
    if (lane < 8u) { reconstructCoverageX[lane] = input.coveragePixel.x; }
    if ((lane & 7u) == 0u) { reconstructCoverageY[lane >> 3u] = input.coveragePixel.y; }
    workgroupBarrier();
    coverageOrigin = vec2<i32>(reconstructCoverageX[0], reconstructCoverageY[0]) - vec2<i32>(coverageRadius);
    let coverageLast = vec2<i32>(reconstructCoverageX[7], reconstructCoverageY[7]) + vec2<i32>(coverageRadius);
    let coverageFootprint = coverageLast - coverageOrigin + vec2<i32>(1);
    let maxCov = vec2<i32>(coverageSize) - vec2<i32>(1);
    var needsRows = false;
    for (var n = lane; n < u32(coverageFootprint.y) * 15u; n += 64u) {
      let ny = (n * 4370u) >> 16u;
      let nx = n - ny * 15u;
      if (i32(nx) >= coverageFootprint.x) { continue; }
      let p = clamp(coverageOrigin + vec2<i32>(i32(nx), i32(ny)), vec2<i32>(0), maxCov);
      let packedCoverage = textureLoad(coverage, p, 0);
      reconstructCoverageTile[n] = tsrPackRgba16(packedCoverage);
      needsRows = needsRows || packedCoverage.z < 0.0 || packedCoverage.w < 1.0;
    }
    if (needsRows) { atomicOr(&coverageNeedsRows, 1u); }
    workgroupBarrier();
    let rows = reconstructCoverageY[7] + coverageRadius - coverageOrigin.y + 1;
    let count = select(0u, u32(rows) * 8u, atomicLoad(&coverageNeedsRows) != 0u);
    for (var n = lane; n < count; n += 64u) {
      let column = n & 7u;
      let row = n >> 3u;
      let xCenter = reconstructCoverageX[column];
      let pCenter = clamp(vec2<i32>(xCenter, coverageOrigin.y + i32(row)), vec2<i32>(0), maxCov);
      let localCenter = pCenter - coverageOrigin;
      var farthest = tsrUnpackRgba16(reconstructCoverageTile[u32(localCenter.y * 15 + localCenter.x)]).z;
      var background = false;
      var selected = 65535u;
      var nearestDepth = 0.0;
      for (var x = -coverageRadius; x <= coverageRadius; x++) {
        let pixel = clamp(pCenter + vec2<i32>(x, 0), vec2<i32>(0), maxCov);
        let local = pixel - coverageOrigin;
        let index = u32(local.y * 15 + local.x);
        let candidate = tsrUnpackRgba16(reconstructCoverageTile[index]);
        background = background || candidate.z < 0.0;
        farthest = max(farthest, candidate.z);
        if (candidate.z >= 0.0 && candidate.w < 2.0 && (selected == 65535u || candidate.z < nearestDepth)) {
          selected = index;
          nearestDepth = candidate.z;
        }
      }
      reconstructCoverageRows[n] = vec2<u32>(selected | select(0u, 65536u, background), bitcast<u32>(farthest));
    }
  }
  workgroupBarrier();

  let inside = all(id.xy < size);
                                  
  let result = tsrReconstruct(input, size, inputOrigin, coverageOrigin, secondaryOrigin, useSecondaryCache);
  if (inside) {
    let pixel = vec2<i32>(id.xy);
    textureStore(colorOutput, pixel, result.color);
    textureStore(temporalOutput, pixel, result.temporal);
    textureStore(metadataOutput, pixel, result.metadata);
  }
  tsrPublishHalf(id.xy, lane, size, result.color);
}
`,Ws=`                                                                             
struct TsrReconstructionResult {
  @location(0) color: vec4<f32>,
  @location(1) temporal: vec4<f32>,
  @location(2) metadata: vec4<f32>,
};

const TSR_MAX_10_BIT_FLOAT: f32 = 64512.0;

                                                                                            
struct TsrCatmull5 {
  uv0: vec2<f32>,
  uv1: vec2<f32>,
  uv2: vec2<f32>,
  uv3: vec2<f32>,
  uv4: vec2<f32>,
  w0: f32,
  w1: f32,
  w3: f32,
  w4: f32,
};

fn tsrCatmull5Coords(uv: vec2<f32>, size: vec2<f32>) -> TsrCatmull5 {
  let inverse = 1.0 / size;
  let coordinate = uv * size;
  let origin = floor(coordinate - 0.5) + 1.0;
  let f = coordinate - origin;
  let f2 = f * f;
  let t0 = (0.25 * f2 - 0.0625) * (1.125 - 0.5 * f2.yx);
  let w0 = t0 - 2.0 * f * t0;
  let w3 = t0 + 2.0 * f * t0;
  let centerUv = (origin - 0.5) * inverse;
  let tap = ((1.25 - f2) * f + 0.5) * inverse;
  let low = 0.5 * inverse;
  let high = vec2<f32>(1.0) - low;
  return TsrCatmull5(
    clamp(centerUv + vec2<f32>(-inverse.x, tap.y), low, high),
    clamp(centerUv + vec2<f32>(2.0 * inverse.x, tap.y), low, high),
    clamp(centerUv + tap, low, high),
    clamp(centerUv + vec2<f32>(tap.x, -inverse.y), low, high),
    clamp(centerUv + vec2<f32>(tap.x, 2.0 * inverse.y), low, high),
    w0.x, w3.x, w0.y, w3.y,
  );
}

                                                                                                
                                                                                              
fn tsrHistory(history: texture_2d<f32>, k: TsrCatmull5) -> vec3<f32> {
  let c0 = textureSampleLevel(history, linearSampler, k.uv0, 0.0).rgb;
  let c1 = textureSampleLevel(history, linearSampler, k.uv1, 0.0).rgb;
  let c2 = textureSampleLevel(history, linearSampler, k.uv2, 0.0).rgb;
  let c3 = textureSampleLevel(history, linearSampler, k.uv3, 0.0).rgb;
  let c4 = textureSampleLevel(history, linearSampler, k.uv4, 0.0).rgb;
  var result = c2 + (c0 - c2) * k.w0 + (c1 - c2) * k.w1 + (c3 - c2) * k.w3 + (c4 - c2) * k.w4;
  if (any(result < vec3<f32>(0.0))) {
    result = max(c2, vec3<f32>(0.0));
  }
  return result;
}

                                                                                              
fn tsrHistoryValidity(metadata: texture_2d<f32>, k: TsrCatmull5) -> f32 {
  let m0 = textureSampleLevel(metadata, linearSampler, k.uv0, 0.0).r;
  let m1 = textureSampleLevel(metadata, linearSampler, k.uv1, 0.0).r;
  let m2 = textureSampleLevel(metadata, linearSampler, k.uv2, 0.0).r;
  let m3 = textureSampleLevel(metadata, linearSampler, k.uv3, 0.0).r;
  let m4 = textureSampleLevel(metadata, linearSampler, k.uv4, 0.0).r;
  let v = m2 + (m0 - m2) * k.w0 + (m1 - m2) * k.w1 + (m3 - m2) * k.w3 + (m4 - m2) * k.w4;
  return saturate(v);
}

                                                                                
                                                                       
                                                                          
fn tsrSampleWeight(upscaleFactor: f32, delta: vec2<f32>, minContribution: f32) -> f32 {
  let x2 = saturate(upscaleFactor*upscaleFactor*dot(delta,delta));
  return saturate((0.9*x2 - 1.9)*x2 + 1.0 + minContribution);
}

                                                                                                  
fn tsrInputOffset(position: vec2<f32>, pixel: vec2<i32>) -> vec2<f32> {
  return clamp(position - (vec2<f32>(pixel) + 0.5), vec2<f32>(-0.5), vec2<f32>(0.5));
}

                                                                                     
                                                                                         
                                                                          
fn tsrPrevWeightMultiplier(blendFactor: f32) -> f32 {
  return (1.0 - blendFactor)/max(blendFactor, 1e-20);
}

                                                                                
                                                                                 
                                                                                    
                                                                                 
                                                                                 
                                                   
struct TsrFilteredInput {
  color: vec3<f32>,
  low: vec3<f32>,
  high: vec3<f32>,
};
fn tsrFilteredInput(dKO: vec2<f32>, sourcePixel: vec2<i32>, sceneSize: vec2<u32>,
  inputOrigin: vec2<i32>, kernelFactor: f32, exposure: f32) -> TsrFilteredInput {
  let toward = select(vec2<f32>(1.0), vec2<f32>(-1.0), dKO < vec2<f32>(0.0));
  let square = select(vec2<f32>(-1.0), vec2<f32>(1.0), abs(dKO) >= vec2<f32>(0.25));
  let duplicated = square.x + square.y == 2.0;
  let maxS = vec2<i32>(sceneSize) - vec2<i32>(1);
                                                          
  let center = tsrCachedScene(sourcePixel, inputOrigin).rgb;
  var total = tsrSampleWeight(kernelFactor, -dKO, 0.005) * tsrHdrWeight4(center, exposure);
  var delta = vec3<f32>(0.0);
  var low = center;
  var high = center;
                                         
  let o1 = vec2<f32>(toward.x, 0.0);
  let s1 = tsrCachedScene(clamp(sourcePixel + vec2<i32>(o1), vec2<i32>(0), maxS), inputOrigin).rgb;
  let tw1 = tsrSampleWeight(kernelFactor, o1 - dKO, 0.005) * tsrHdrWeight4(s1, exposure);
  low = min(low, s1); high = max(high, s1); delta += (s1 - center) * tw1; total += tw1;
                                       
  let o2 = vec2<f32>(0.0, toward.y);
  let s2 = tsrCachedScene(clamp(sourcePixel + vec2<i32>(o2), vec2<i32>(0), maxS), inputOrigin).rgb;
  let tw2 = tsrSampleWeight(kernelFactor, o2 - dKO, 0.005) * tsrHdrWeight4(s2, exposure);
  low = min(low, s2); high = max(high, s2); delta += (s2 - center) * tw2; total += tw2;
                                     
  let o3 = vec2<f32>(square.x * toward.x, saturate(square.x) * toward.y);
  let s3 = tsrCachedScene(clamp(sourcePixel + vec2<i32>(o3), vec2<i32>(0), maxS), inputOrigin).rgb;
  let tw3 = tsrSampleWeight(kernelFactor, o3 - dKO, 0.005) * tsrHdrWeight4(s3, exposure);
  low = min(low, s3); high = max(high, s3); delta += (s3 - center) * tw3; total += tw3;
                                                                            
  if (!duplicated) {
    let o4 = vec2<f32>(saturate(square.y) * toward.x, square.y * toward.y);
    let s4 = tsrCachedScene(clamp(sourcePixel + vec2<i32>(o4), vec2<i32>(0), maxS), inputOrigin).rgb;
    let tw4 = tsrSampleWeight(kernelFactor, o4 - dKO, 0.005) * tsrHdrWeight4(s4, exposure);
    low = min(low, s4); high = max(high, s4); delta += (s4 - center) * tw4; total += tw4;
  }
  return TsrFilteredInput(center + delta / total, low, high);
}

struct TsrReconstructionInput {
  uv: vec2<f32>,
  currentUv: vec2<f32>,
  sourcePixel: vec2<i32>,
  coveragePixel: vec2<i32>,
  secondaryPixel: vec2<i32>,
  column: u32,
};
fn tsrReconstructionInput(pixel: vec2<u32>, size: vec2<u32>) -> TsrReconstructionInput {
  let uv=(vec2<f32>(pixel)+0.5)/vec2<f32>(size);
  let currentUv=uv+params.jitter;
  return TsrReconstructionInput(uv, currentUv, tsrPixel(currentUv,textureDimensions(scene)),
    tsrPixel(currentUv,textureDimensions(coverage)), tsrPixel(uv,textureDimensions(secondary)), pixel.x%8u);
}
fn tsrReconstruct(input: TsrReconstructionInput, size: vec2<u32>, inputOrigin: vec2<i32>,
  coverageOrigin: vec2<i32>, secondaryOrigin: vec2<i32>, useSecondaryCache: bool) -> TsrReconstructionResult {
  let uv=input.uv;
  let currentUv=input.currentUv;
  let sourcePixel=input.sourcePixel;
  let coveragePixel=input.coveragePixel;
  let inputPixel = tsrPixel(uv, vec2<u32>(params.inputSize));
  let exposure = tsrExposure(params.flicker.z);
  let ratio=vec2<f32>(textureDimensions(coverage))/params.inputSize;
  let coverageRadius=min(3,i32(ceil(max(ratio.x,ratio.y))));
  let nearest = tsrCachedScene(sourcePixel,inputOrigin);
  let analysis = textureLoad(decision, inputPixel, 0);
                                                                                                     
  let inputGeometry = TsrGeometry(
    textureLoad(dilated, inputPixel, 0),
    textureLoad(dilatedEdge, inputPixel, 0).b > 0.5,
  );
  var geometry = inputGeometry;
  if (params.hasCoverage != 0u) {
    let full = tsrCoverageGeometry(coveragePixel,coverageRadius,coverageOrigin,input.column);
    if (full.packed.z >= 0.0) { geometry = full; }
    if (inputGeometry.packed.z >= 0.0 && inputGeometry.packed.w >= 1.0) { geometry = inputGeometry; }
  }
  let packed = geometry.packed;
  let temporal = unpackSceneTemporalV1(packed);
                                                                                                   
                                                                                                     
                                                                                                    
                                    
  var snapshot = vec3<f32>(0.0);
  var resurrected = false;
  if (params.analysisValid != 0u && params.resurrection.x != 0u && temporal.validDepth &&
      tsrDecisionResurrected(analysis.a)) {
    snapshot = tsrResurrectionScreen(uv, temporal.viewDepth, params.clipToResurrectionClip, params.projectionZ);
    resurrected = snapshot.z > 0.0;
  }
                                                                                                 
                                                                                                  
  let reprojection = tsrReproject(temporal, previousTemporal, uv, temporal.motionUv,
    params.depthModel, params.clipToPrevClip, params.projectionZ, geometry.depthEdge);
  let motionUv = select(reprojection.motionUv, uv - tsrScreenToUv(snapshot.xy), resurrected);
  let previousUv = uv - motionUv;
  let disoccluded = !resurrected && !reprojection.matches;
  var reactive = temporal.reactive;
  if (params.hasSecondary != 0u) {
    reactive = max(reactive, tsrSecondaryReactive(input.secondaryPixel, secondaryOrigin, useSecondaryCache));
  }
  let speed = length(motionUv*vec2<f32>(size));
                                                                                                 
                                                     
  let valid = params.historyValid != 0u && tsrInside(previousUv) &&
    (resurrected || reprojection.usable) && reactive < 1.0;
                                                                                      
                                                                     
                                                                                         
                                                                                    
  let h = 1.0/TSR_HISTORY_SAMPLE_COUNT;
  let inputToHistory = f32(size.x)/params.inputSize.x;
  let analysed = params.analysisValid != 0u;
  let lfr = select(1.0, analysis.r, analysed);
  let disableClamp = select(0.0, analysis.g, analysed);
  let decreaseValidity = select(0.0, analysis.b, analysed);
  let historyKernel = tsrCatmull5Coords(previousUv, vec2<f32>(size));
  var prevValidity = 0.0;
  if (valid && resurrected) { prevValidity = tsrHistoryValidity(resurrectedMetadata, historyKernel); }
  else if (valid) { prevValidity = tsrHistoryValidity(previousMetadata, historyKernel); }
                                                                                                   
                                                                                           
  let aa = textureLoad(spatial, inputPixel, 0);
  let aaOffset = tsrAaDecode(aa.xy);
  let aaLerp = select(1.0, saturate(1.0 - lfr*4.0), valid && !disoccluded);
  let sceneExtent = vec2<i32>(textureDimensions(scene));
  let outputPosition = currentUv*vec2<f32>(sceneExtent) + aaOffset*aaLerp;
  let kernelPixel = clamp(vec2<i32>(floor(outputPosition)), vec2<i32>(0), sceneExtent - 1);
  let dKO = tsrInputOffset(outputPosition, kernelPixel);
  let blendFactor = select(1.0, 1.0 - lfr, valid);
                                                                                            
                                                                                               
  let clampedPrev = min(prevValidity,
    1.0 - (1.0 - TSR_REJECTED_SAMPLE_COUNT*h)*max(decreaseValidity, reactive));
  let coarseCurrent = tsrSampleWeight(1.0, dKO, 0.0)*h;
  let idealCurrent = tsrSampleWeight(inputToHistory, dKO, 0.0)*h;
  let refiningHysteresis = select(1.0, idealCurrent/(clampedPrev + idealCurrent), clampedPrev + idealCurrent > 0.0);
  let coarseRejected = min(coarseCurrent*tsrPrevWeightMultiplier(blendFactor), 1.0);
  let coarseRefining = min(coarseCurrent*tsrPrevWeightMultiplier(refiningHysteresis), 1.0);
  let refining = min(select(1.0, 0.0, coarseRejected < coarseRefining), saturate(clampedPrev*TSR_HISTORY_SAMPLE_COUNT));
                                                                                     
                                                                                           
  let kernelLerp = select(0.0, saturate(lfr*16.0 - 13.0)*refining, valid && !disoccluded);
                                                                                  
  let filtered = tsrFilteredInput(dKO, kernelPixel, textureDimensions(scene), inputOrigin,
    mix(1.0 - 0.5*aa.z, inputToHistory, kernelLerp), exposure);
  let current = filtered.color;
  let currentWeight = tsrSampleWeight(mix(1.0, inputToHistory, kernelLerp), dKO, 0.0)*h;
  var prevWeight = min(select(coarseCurrent, currentWeight, currentWeight > 0.0)*tsrPrevWeightMultiplier(blendFactor), clampedPrev);
  prevWeight = min(prevWeight, 1.0 - currentWeight);
  var result = current;
                                                                                                    
  if (valid && prevWeight > 0.0) {
    var reprojected: vec3<f32>;
    if (resurrected) { reprojected = tsrHistory(resurrectedColor, historyKernel); }
    else { reprojected = tsrHistory(previousColor, historyKernel); }
    let clampedHistory = clamp(reprojected, filtered.low, filtered.high);
    let blendClamped = (1.0 - disableClamp)*tsrHdrWeight4(clampedHistory, exposure);
    let blendRaw = disableClamp*tsrHdrWeight4(reprojected, exposure);
    let blendSum = blendClamped + blendRaw;
    let history = select(clampedHistory, clampedHistory + (reprojected - clampedHistory)*(blendRaw/blendSum), blendSum > 0.0);
    let amplitude = clamp(1.0 - TSR_VELOCITY_SAMPLE_COUNT*h, 0.0, 1.0);
    let historyLuma = history.r + 2.0*history.g + history.b;
    let currentLuma = current.r + 2.0*current.g + current.b;
    let stability = abs(currentLuma - historyLuma)/max(max(currentLuma, historyLuma), 1e-4);
    prevWeight = min(prevWeight, max(1.0 - amplitude*saturate(speed), stability));
    let blendHistory = prevWeight*tsrHdrWeightY(tsrLuma4(history), exposure);
    let blendCurrent = currentWeight*tsrHdrWeight4(current, exposure);
    let total = blendHistory + blendCurrent;
    if (total > 0.0) { result = history + (current - history)*(blendCurrent/total); }
  }
  let validity = ceil(255.0*(currentWeight + prevWeight))/255.0;
  return TsrReconstructionResult(
    vec4<f32>(clamp(result,vec3<f32>(0.0),vec3<f32>(TSR_MAX_10_BIT_FLOAT)),nearest.a), packed,
    vec4<f32>(validity,lfr,reactive,1.0));
}
`,Gs=`@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var dilated: texture_2d<f32>;
@group(0) @binding(2) var previousColor: texture_2d<f32>;
@group(0) @binding(3) var previousTemporal: texture_2d<f32>;
@group(0) @binding(4) var previousMetadata: texture_2d<f32>;
@group(0) @binding(5) var decision: texture_2d<f32>;
@group(0) @binding(6) var secondary: texture_2d<f32>;
@group(0) @binding(7) var coverage: texture_2d<f32>;
@group(0) @binding(8) var spatial: texture_2d<f32>;
@group(0) @binding(9) var resurrectedColor: texture_2d<f32>;
@group(0) @binding(10) var resurrectedMetadata: texture_2d<f32>;
@group(0) @binding(11) var dilatedEdge: texture_2d<f32>;
@group(0) @binding(12) var linearSampler: sampler;
@group(0) @binding(13) var<uniform> params: TsrParams;

fn tsrCachedScene(p: vec2<i32>, origin: vec2<i32>) -> vec4<f32> {
  return textureLoad(scene, p, 0);
}
fn tsrCoverageGeometry(center: vec2<i32>, radius: i32, origin: vec2<i32>, column: u32) -> TsrGeometry {
  return tsrClosestTemporalAt(coverage, center, radius);
}
fn tsrSecondaryReactive(center: vec2<i32>, origin: vec2<i32>, cached: bool) -> f32 {
  let extent = vec2<i32>(textureDimensions(secondary));
  var reactive = 0.0;
  for (var y = -3; y <= 3; y++) {
    for (var x = -3; x <= 3; x++) {
      let p = clamp(center + vec2<i32>(x, y), vec2<i32>(0), extent - 1);
      reactive = max(reactive, textureLoad(secondary, p, 0).r);
    }
  }
  return reactive;
}
@fragment
fn tsr_reconstruct_fragment(@builtin(position) position: vec4<f32>) -> TsrReconstructionResult {
  return tsrReconstruct(tsrReconstructionInput(vec2<u32>(position.xy), textureDimensions(previousColor)),
    textureDimensions(previousColor), vec2<i32>(0), vec2<i32>(0), vec2<i32>(0), false);
}
`,Ks=`                                                                                                                    
                                                                                                            
@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrHistory: texture_2d<f32>;
@group(0) @binding(2) var tsrRaw: texture_2d<f32>;
@group(0) @binding(3) var tsrDelta: texture_2d<f32>;
@group(0) @binding(4) var tsrDecimate: texture_2d<f32>;
@group(0) @binding(5) var tsrResurrected: texture_2d<f32>;
@group(0) @binding(6) var tsrResurrectedRaw: texture_2d<f32>;
@group(0) @binding(7) var tsrResurrectedDelta: texture_2d<f32>;
@group(0) @binding(8) var linearSampler: sampler;
@group(0) @binding(9) var<uniform> params: TsrParams;
@group(0) @binding(10) var guideOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(11) var decisionOutput: texture_storage_2d<rgba8unorm, write>;

var<workgroup> rjTileA: array<vec2<u32>, 400>;
var<workgroup> rjTileB: array<vec2<u32>, 400>;
var<workgroup> rjAux: array<u32, 400>;
var<workgroup> rjAnyRes: atomic<u32>;
var<workgroup> rjDoRes: u32;

fn rjPack4(v: vec4<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(v.zw));
}
fn rjUnpack4(p: vec2<u32>) -> vec4<f32> {
  return vec4<f32>(unpack2x16float(p.x), unpack2x16float(p.y));
}
fn rjDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn rjDivMod18(n: u32) -> vec2<i32> {
  let y = (n * 3641u) >> 16u;
  return vec2<i32>(i32(n - y * 18u), i32(y));
}
fn rjRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}

fn rjMedian3x3(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> vec2<u32> {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = rjUnpack4(rjTileA[u32(y0 + x0)]);
  var b = rjUnpack4(rjTileA[u32(y1 + x0)]);
  var c = rjUnpack4(rjTileA[u32(y2 + x0)]);
  var lows = min(a, min(b, c)); var highs = max(a, max(b, c));
  let mid0 = tsrMedian3(a, b, c);

  a = rjUnpack4(rjTileA[u32(y0 + x1)]);
  b = rjUnpack4(rjTileA[u32(y1 + x1)]);
  c = rjUnpack4(rjTileA[u32(y2 + x1)]);
  lows = max(lows, min(a, min(b, c))); highs = min(highs, max(a, max(b, c)));
  let mid1 = tsrMedian3(a, b, c);

  a = rjUnpack4(rjTileA[u32(y0 + x2)]);
  b = rjUnpack4(rjTileA[u32(y1 + x2)]);
  c = rjUnpack4(rjTileA[u32(y2 + x2)]);
  lows = max(lows, min(a, min(b, c))); highs = min(highs, max(a, max(b, c)));
  let mid2 = tsrMedian3(a, b, c);
  return rjPack4(tsrMedian3(lows, tsrMedian3(mid0, mid1, mid2), highs));
}

fn rjMaxMin3x3(cx: i32, cy: i32, minL: vec2<i32>, maxL: vec2<i32>, delta: vec3<f32>) -> TsrBlend {
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);

  var m = rjUnpack4(rjTileB[u32(y0 + x0)]);
  var energy = m.rgb; var clampBlend = m.a;
  m = rjUnpack4(rjTileB[u32(y0 + x1)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = rjUnpack4(rjTileB[u32(y0 + x2)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = rjUnpack4(rjTileB[u32(y1 + x0)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = rjUnpack4(rjTileB[u32(y1 + x1)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = rjUnpack4(rjTileB[u32(y1 + x2)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = rjUnpack4(rjTileB[u32(y2 + x0)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = rjUnpack4(rjTileB[u32(y2 + x1)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = rjUnpack4(rjTileB[u32(y2 + x2)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  return TsrBlend(tsrMin3(saturate(vec3<f32>(1.0) - energy / delta)), clampBlend);
}

fn rjCooperativeCloser(groupOrigin: vec2<i32>, local: vec2<i32>, lane: u32, checkSelf: bool) -> bool {
  let diffOrigin = groupOrigin - vec2<i32>(2);
  let p0 = diffOrigin + rjDivMod20(lane);
  let in0 = tsrSmcs(tsrLoadIn(tsrInput, p0).rgb);
  let d0 = abs(in0 - tsrSmcs(tsrLoadIn(tsrHistory, p0).rgb)) - abs(in0 - tsrSmcs(tsrLoadIn(tsrResurrected, p0).rgb));
  rjAux[lane] = bitcast<u32>(d0.x + d0.y + d0.z);
  if (lane < 144u) {
    let n1 = lane + 256u;
    let p1 = diffOrigin + rjDivMod20(n1);
    let in1 = tsrSmcs(tsrLoadIn(tsrInput, p1).rgb);
    let d1 = abs(in1 - tsrSmcs(tsrLoadIn(tsrHistory, p1).rgb)) - abs(in1 - tsrSmcs(tsrLoadIn(tsrResurrected, p1).rgb));
    rjAux[n1] = bitcast<u32>(d1.x + d1.y + d1.z);
  }
  workgroupBarrier();

  let s0c = rjDivMod18(lane) + vec2<i32>(1);
  let ry0 = (s0c.y - 1) * 20; let ry1 = s0c.y * 20; let ry2 = (s0c.y + 1) * 20;
  let sum0 =
    bitcast<f32>(rjAux[u32(ry0 + s0c.x - 1)]) + bitcast<f32>(rjAux[u32(ry0 + s0c.x)]) + bitcast<f32>(rjAux[u32(ry0 + s0c.x + 1)]) +
    bitcast<f32>(rjAux[u32(ry1 + s0c.x - 1)]) + bitcast<f32>(rjAux[u32(ry1 + s0c.x)]) + bitcast<f32>(rjAux[u32(ry1 + s0c.x + 1)]) +
    bitcast<f32>(rjAux[u32(ry2 + s0c.x - 1)]) + bitcast<f32>(rjAux[u32(ry2 + s0c.x)]) + bitcast<f32>(rjAux[u32(ry2 + s0c.x + 1)]);
  rjTileA[lane].x = select(0u, 1u, sum0 > 1.35);
  if (lane < 68u) {
    let m1 = lane + 256u;
    let s1c = rjDivMod18(m1) + vec2<i32>(1);
    let qy0 = (s1c.y - 1) * 20; let qy1 = s1c.y * 20; let qy2 = (s1c.y + 1) * 20;
    let sum1 =
      bitcast<f32>(rjAux[u32(qy0 + s1c.x - 1)]) + bitcast<f32>(rjAux[u32(qy0 + s1c.x)]) + bitcast<f32>(rjAux[u32(qy0 + s1c.x + 1)]) +
      bitcast<f32>(rjAux[u32(qy1 + s1c.x - 1)]) + bitcast<f32>(rjAux[u32(qy1 + s1c.x)]) + bitcast<f32>(rjAux[u32(qy1 + s1c.x + 1)]) +
      bitcast<f32>(rjAux[u32(qy2 + s1c.x - 1)]) + bitcast<f32>(rjAux[u32(qy2 + s1c.x)]) + bitcast<f32>(rjAux[u32(qy2 + s1c.x + 1)]);
    rjTileA[m1].x = select(0u, 1u, sum1 > 1.35);
  }
  workgroupBarrier();
  if (!checkSelf) { return false; }
  let cx = local.x + 1; let cy = local.y + 1;
  let cy0 = (cy - 1) * 18; let cy1 = cy * 18; let cy2 = (cy + 1) * 18;
  let count =
    rjTileA[u32(cy0 + cx - 1)].x + rjTileA[u32(cy0 + cx)].x + rjTileA[u32(cy0 + cx + 1)].x +
    rjTileA[u32(cy1 + cx - 1)].x + rjTileA[u32(cy1 + cx)].x + rjTileA[u32(cy1 + cx + 1)].x +
    rjTileA[u32(cy2 + cx - 1)].x + rjTileA[u32(cy2 + cx)].x + rjTileA[u32(cy2 + cx + 1)].x;
  return count > 4u;
}

@compute @workgroup_size(16, 16)
fn tsr_reject(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let groupOrigin = vec2<i32>(group.xy * 16u);
  let tileOrigin = groupOrigin - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);
  let inside = all(id.xy < vec2<u32>(params.inputSize));
  let pixel = vec2<i32>(id.xy);
  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;

  if (lane == 0u) {
    atomicStore(&rjAnyRes, 0u);
    rjDoRes = 0u;
  }

                                               
  rjTileA[lane] = rjPack4(tsrLoadIn(tsrRaw, tileOrigin + rjDivMod20(lane)));
  if (lane < 144u) {
    let n1 = lane + 256u;
    rjTileA[n1] = rjPack4(tsrLoadIn(tsrRaw, tileOrigin + rjDivMod20(n1)));
  }
  workgroupBarrier();

                                               
  rjTileB[u32(cy * 20 + cx)] = rjMedian3x3(cx, cy, minL, maxL);
  if (lane < 68u) {
    let r = rjRing18(lane);
    rjTileB[u32(r.y * 20 + r.x)] = rjMedian3x3(r.x, r.y, minL, maxL);
  }
  workgroupBarrier();

  var blend = TsrBlend(0.0, 1.0);
  if (inside) {
    blend = rjMaxMin3x3(cx, cy, minL, maxL, tsrLoadIn(tsrDelta, pixel).rgb);
  }

  var resurrection = vec4<f32>(0.0, 0.0, 0.0, -1.0);
  var resurrect = false;
  if (params.resurrection.x != 0u) {
    var candidatePixel = false;
    if (inside && blend.rejection < 0.5) {
      resurrection = tsrLoadIn(tsrResurrected, pixel);
      if (resurrection.a >= 0.0) {
        candidatePixel = true;
        atomicOr(&rjAnyRes, 1u);
      }
    }
    workgroupBarrier();
    if (lane == 0u) { rjDoRes = atomicLoad(&rjAnyRes); }
    workgroupBarrier();
    if (workgroupUniformLoad(&rjDoRes) != 0u) {
      let closer = rjCooperativeCloser(groupOrigin, vec2<i32>(local.xy), lane, candidatePixel);
      if (lane == 0u) { atomicStore(&rjAnyRes, 0u); }
      workgroupBarrier();
      if (closer) { atomicOr(&rjAnyRes, 1u); }
      workgroupBarrier();
      if (lane == 0u) { rjDoRes = atomicLoad(&rjAnyRes); }
      workgroupBarrier();
      if (workgroupUniformLoad(&rjDoRes) != 0u) {
        rjTileA[lane] = rjPack4(tsrLoadIn(tsrResurrectedRaw, tileOrigin + rjDivMod20(lane)));
        if (lane < 144u) {
          let n1 = lane + 256u;
          rjTileA[n1] = rjPack4(tsrLoadIn(tsrResurrectedRaw, tileOrigin + rjDivMod20(n1)));
        }
        workgroupBarrier();
        rjTileB[u32(cy * 20 + cx)] = rjMedian3x3(cx, cy, minL, maxL);
        if (lane < 68u) {
          let r = rjRing18(lane);
          rjTileB[u32(r.y * 20 + r.x)] = rjMedian3x3(r.x, r.y, minL, maxL);
        }
        workgroupBarrier();
        if (closer) {
          let candidate = rjMaxMin3x3(cx, cy, minL, maxL, tsrLoadIn(tsrResurrectedDelta, pixel).rgb);
          if (candidate.rejection - blend.rejection > 0.1) {
            resurrect = true;
            blend = candidate;
          }
        }
      }
    }
  }

                                                                                                  
                                                                                           
  let rawHistory = select(vec4<f32>(0.0, 0.0, 0.0, 1.0), tsrLoadIn(tsrHistory, pixel), inside);
  let disoccluded = rawHistory.a < 0.5;
  let freshHistory = disoccluded && !resurrect;
  if (lane == 0u) {
    atomicStore(&rjAnyRes, 0u);
    rjDoRes = 0u;
  }
  workgroupBarrier();
  if (inside && (blend.rejection < 0.25 || freshHistory)) {
    atomicOr(&rjAnyRes, 1u);
  }
  let epOrigin = groupOrigin - vec2<i32>(1);
  let ec0 = rjDivMod18(lane);
  let ep0 = epOrigin + ec0;
  rjAux[lane] = pack4x8unorm(vec4<f32>(tsrLoadIn(tsrDecimate, ep0).rg, 0.0, 0.0));
  if (lane < 68u) {
    let en1 = lane + 256u;
    let ep1 = epOrigin + rjDivMod18(en1);
    rjAux[en1] = pack4x8unorm(vec4<f32>(tsrLoadIn(tsrDecimate, ep1).rg, 0.0, 0.0));
  }
  workgroupBarrier();
  if (lane == 0u) { rjDoRes = atomicLoad(&rjAnyRes); }
  workgroupBarrier();

  let doAlias = workgroupUniformLoad(&rjDoRes) != 0u;
  if (doAlias) {
    rjTileA[lane] = rjPack4(vec4<f32>(tsrSmcs(tsrLoadIn(tsrInput, ep0).rgb), 0.0));
    if (lane < 68u) {
      let en1 = lane + 256u;
      let ep1 = epOrigin + rjDivMod18(en1);
      rjTileA[en1] = rjPack4(vec4<f32>(tsrSmcs(tsrLoadIn(tsrInput, ep1).rgb), 0.0));
    }
    workgroupBarrier();
  }

  if (!inside) { return; }
  let dx = i32(local.x) + 1;
  let dy = i32(local.y) + 1;
  let dr0 = (dy - 1) * 18; let dr1 = dy * 18; let dr2 = (dy + 1) * 18;

  var aliasingVisible = false;
  if (doAlias && (blend.rejection < 0.25 || freshHistory)) {
    var c = rjUnpack4(rjTileA[u32(dr0 + dx - 1)]).rgb;
    var boxLow = c; var boxHigh = c;
    c = rjUnpack4(rjTileA[u32(dr0 + dx)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    c = rjUnpack4(rjTileA[u32(dr0 + dx + 1)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    c = rjUnpack4(rjTileA[u32(dr1 + dx - 1)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    c = rjUnpack4(rjTileA[u32(dr1 + dx)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    c = rjUnpack4(rjTileA[u32(dr1 + dx + 1)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    c = rjUnpack4(rjTileA[u32(dr2 + dx - 1)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    c = rjUnpack4(rjTileA[u32(dr2 + dx)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    c = rjUnpack4(rjTileA[u32(dr2 + dx + 1)]).rgb; boxLow = min(boxLow, c); boxHigh = max(boxHigh, c);
    aliasingVisible = dot(boxHigh - boxLow, vec3<f32>(0.299, 0.587, 0.114)) > 0.05;
  }

  let centerDec = unpack4x8unorm(rjAux[u32(dr1 + dx)]);
  let inputUncertainty = centerDec.r;
  var historyUncertainty = select(centerDec.g, resurrection.a, resurrect);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr0 + dx - 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr0 + dx)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr0 + dx + 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr1 + dx - 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr1 + dx + 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr2 + dx - 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr2 + dx)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rjAux[u32(dr2 + dx + 1)]).g);

  let input = tsrLoadIn(tsrInput, pixel).rgb;
  let historyRgb = select(rawHistory.rgb, resurrection.rgb, resurrect);
  let rejection = blend.rejection;
  let spatialAntiAlias = aliasingVisible && (rejection < 0.25 || freshHistory);
  let ratio = params.inputSize.x / params.outputSize.x;
  let theoric = 1.0 / (1.0 + TSR_HISTORY_SAMPLE_COUNT / (ratio * ratio));
  let total = select(saturate(1.0 - rejection * 4.0), 1.0, disoccluded);
  let blendFinal = max(max(theoric, 1.0 - rejection), total);
  let exposedInput = tsrAddPerceptionAdd(tsrGcsToLinear(input));
  let exposedHistory = tsrAddPerceptionAdd(tsrGcsToLinear(historyRgb));
  let guide = tsrLinearToGcs(tsrRemovePerceptionAdd(
    exposedInput * blendFinal - exposedHistory * (blendFinal - 1.0)));

  let disableClamp = select(min(blend.clampBlend, min(inputUncertainty, historyUncertainty)), 0.0, freshHistory);
  let increaseValidity = select(blend.clampBlend, 0.0, freshHistory);
  let mask = (select(0.0, 1.0, spatialAntiAlias) + select(0.0, 2.0, resurrect)) * (1.0 / 255.0);
  textureStore(guideOutput, pixel, vec4<f32>(guide, inputUncertainty));
  textureStore(decisionOutput, pixel, vec4<f32>(rejection, disableClamp, 1.0 - increaseValidity, mask));
}
`,qs=`                                                                                             
                                                                                             
                                                                                   
const TSR_FILTERING_WEIGHT: f32 = 0.25;                                                   
const TSR_QUANTIZATION_ERROR: f32 = 0.00048828125;                                                   
const TSR_MOIRE_LUMA_TO_CHANNEL: f32 = 3.0;

fn tsrLoadIn(t: texture_2d<f32>, p: vec2<i32>) -> vec4<f32> {
  return textureLoad(t, clamp(p, vec2<i32>(0), vec2<i32>(params.inputSize) - 1), 0);
}
fn tsrMin3(v: vec3<f32>) -> f32 { return min(v.x, min(v.y, v.z)); }
                                                                                         
fn tsrSmcs(g: vec3<f32>) -> vec3<f32> { return g * g; }
fn tsrBlurWeight(x: i32, y: i32) -> f32 {
  return select(0.5, 0.25, x != 0) * select(0.5, 0.25, y != 0);
}

                                                                               
                                                                                      
                                                                                  
                                                                                 
struct TsrClampResult {
  @location(0) input: vec4<f32>,
  @location(1) history: vec4<f32>,
};
fn tsrEncoded(tex: texture_2d<f32>, p: vec2<i32>) -> vec3<f32> {
  return tsrSmcs(tsrLoadIn(tex, p).rgb);
}
                                                                                                   
                                                                                                      
fn tsrClamp(inputTex: texture_2d<f32>, historyTex: texture_2d<f32>, pixel: vec2<i32>) -> TsrClampResult {
  var inputBoundLow = vec3<f32>(1e30);
  var inputBoundHigh = vec3<f32>(-1e30);
  var historyBoundLow = vec3<f32>(1e30);
  var historyBoundHigh = vec3<f32>(-1e30);
  for (var qy = -1; qy <= 1; qy++) {
    for (var qx = -1; qx <= 1; qx++) {
      let q = pixel + vec2<i32>(qx, qy);
      var inputLow = vec3<f32>(1e30);
      var inputHigh = vec3<f32>(-1e30);
      var historyLow = vec3<f32>(1e30);
      var historyHigh = vec3<f32>(-1e30);
      for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
          let a = tsrEncoded(inputTex, q + vec2<i32>(x, y));
          let b = tsrEncoded(historyTex, q + vec2<i32>(x, y));
          inputLow = min(inputLow, a);
          inputHigh = max(inputHigh, a);
          historyLow = min(historyLow, b);
          historyHigh = max(historyHigh, b);
        }
      }
      let boundary = tsrFastClamp(tsrEncoded(historyTex, q), inputLow, inputHigh);
      inputBoundLow = min(inputBoundLow, boundary);
      inputBoundHigh = max(inputBoundHigh, boundary);
      let guide = tsrFastClamp(tsrEncoded(inputTex, q), historyLow, historyHigh);
      historyBoundLow = min(historyBoundLow, guide);
      historyBoundHigh = max(historyBoundHigh, guide);
    }
  }
  return TsrClampResult(
    vec4<f32>(tsrFastClamp(tsrEncoded(inputTex, pixel), inputBoundLow, inputBoundHigh), 1.0),
    vec4<f32>(tsrFastClamp(tsrEncoded(historyTex, pixel), historyBoundLow, historyBoundHigh), 1.0));
}

                                                                               
struct TsrMeasureResult {
  @location(0) raw: vec4<f32>,
  @location(1) delta: vec4<f32>,
};
                                                                                            
                                                                                                
                                                                                                  
                                                                                                    
fn tsrMeasure(inputTex: texture_2d<f32>, clampedInputTex: texture_2d<f32>,
  clampedHistoryTex: texture_2d<f32>, moireError: f32, pixel: vec2<i32>) -> TsrMeasureResult {
  let error = vec3<f32>(TSR_QUANTIZATION_ERROR);
  var filteredHistory = vec3<f32>(0.0);
  var filteredInput = vec3<f32>(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let p = pixel + vec2<i32>(x, y);
      filteredHistory += tsrLoadIn(clampedHistoryTex, p).rgb * tsrBlurWeight(x, y);
      filteredInput += tsrLoadIn(clampedInputTex, p).rgb * tsrBlurWeight(x, y);
    }
  }
  var variation = vec3<f32>(0.0);
  var boxLow = vec3<f32>(1e30);
  var boxHigh = vec3<f32>(-1e30);
  var inputLow = vec3<f32>(1e30);
  var inputHigh = vec3<f32>(-1e30);
  for (var qy = -1; qy <= 1; qy++) {
    for (var qx = -1; qx <= 1; qx++) {
      let q = pixel + vec2<i32>(qx, qy);
      var blur = vec3<f32>(0.0);
      var sumC = vec3<f32>(0.0);
      var sumD = vec3<f32>(0.0);
      var centerC = vec3<f32>(0.0);
      var centerD = vec3<f32>(0.0);
      for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
          let p = q + vec2<i32>(x, y);
          let c = tsrLoadIn(clampedInputTex, p).rgb;
          let d = abs(tsrSmcs(tsrLoadIn(inputTex, p).rgb) - c);
          blur += c * tsrBlurWeight(x, y);
          sumC += c;
          sumD += d;
          if (x == 0 && y == 0) { centerC = c; centerD = d; }
        }
      }
      let variationD = 1.125 * centerD - 0.125 * sumD;
      let variationC = 1.125 * centerC - 0.125 * sumC;
      variation += min(abs(variationD), abs(variationC)) * tsrBlurWeight(qx, qy);
      boxLow = min(boxLow, blur);
      boxHigh = max(boxHigh, blur);
      inputLow = min(inputLow, centerC);
      inputHigh = max(inputHigh, centerC);
    }
  }
  let inputBoxSize = inputHigh - inputLow;
  var clampError = max(error, variation);
  clampError = max(clampError, inputBoxSize * (TSR_FILTERING_WEIGHT * 0.25));
  clampError = clampError + error;
  boxLow = boxLow - clampError;
  boxHigh = boxHigh + clampError;
                                                                                               
                                               
  let moireSize = vec3<f32>(TSR_MOIRE_LUMA_TO_CHANNEL * moireError);
  let clampedFiltered = tsrFastClamp(filteredHistory,
    min(boxLow, boxHigh - moireSize), max(boxHigh, boxLow + moireSize));
  let clampedEnergy = abs(clampedFiltered - filteredHistory);
  let energySum = clampedEnergy.x + clampedEnergy.y + clampedEnergy.z;
  let energyAmount = select(vec3<f32>(0.0), clampedEnergy / energySum, energySum > 0.0);
  var boxSize = inputBoxSize * TSR_FILTERING_WEIGHT + error * (2.0 * TSR_FILTERING_WEIGHT);
  boxSize = max(boxSize, energyAmount * (TSR_FILTERING_WEIGHT * 3.0 * moireError));
  let delta = max(abs(filteredInput - filteredHistory), boxSize);
  let factor = saturate(vec3<f32>(1.0) - clampedEnergy / delta);
  return TsrMeasureResult(vec4<f32>(clampedEnergy, tsrMin3(factor)), vec4<f32>(delta, 1.0));
}

                                                                               
                                                                                         
                                                                                     
fn tsrMedian3(a: vec4<f32>, b: vec4<f32>, c: vec4<f32>) -> vec4<f32> {
  return max(min(a, b), min(max(a, b), c));
}
fn tsrMedian9(tex: texture_2d<f32>, center: vec2<i32>) -> vec4<f32> {
  var lows = vec4<f32>(-1e30);
  var highs = vec4<f32>(1e30);
  var mids: array<vec4<f32>, 3>;
  for (var x = -1; x <= 1; x++) {
    let a = tsrLoadIn(tex, center + vec2<i32>(x, -1));
    let b = tsrLoadIn(tex, center + vec2<i32>(x, 0));
    let c = tsrLoadIn(tex, center + vec2<i32>(x, 1));
    lows = max(lows, min(a, min(b, c)));
    highs = min(highs, max(a, max(b, c)));
    mids[x + 1] = tsrMedian3(a, b, c);
  }
  return tsrMedian3(lows, tsrMedian3(mids[0], mids[1], mids[2]), highs);
}
struct TsrRejectResult {
  @location(0) guide: vec4<f32>,
  @location(1) decision: vec4<f32>,
};
                                                                                                  
                                                                
struct TsrBlend {
  rejection: f32,
  clampBlend: f32,
};
fn tsrRejectionBlend(rawTex: texture_2d<f32>, deltaTex: texture_2d<f32>, pixel: vec2<i32>) -> TsrBlend {
  var energy = vec3<f32>(0.0);
  var clampBlend = 1.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let median = tsrMedian9(rawTex, pixel + vec2<i32>(x, y));
      energy = max(energy, median.rgb);
      clampBlend = min(clampBlend, median.a);
    }
  }
  let delta = tsrLoadIn(deltaTex, pixel).rgb;
  return TsrBlend(tsrMin3(saturate(vec3<f32>(1.0) - energy / delta)), clampBlend);
}
                                                                                                   
                                                                                                    
                                                                                        
fn tsrResurrectionCloser(inputTex: texture_2d<f32>, historyTex: texture_2d<f32>,
  resurrectedTex: texture_2d<f32>, pixel: vec2<i32>) -> bool {
  if (tsrLoadIn(resurrectedTex, pixel).a < 0.0) { return false; }
  var closerCount = 0.0;
  for (var qy = -1; qy <= 1; qy++) {
    for (var qx = -1; qx <= 1; qx++) {
      var totalMatchDiff = 0.0;
      for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
          let p = pixel + vec2<i32>(qx + x, qy + y);
          let exposedInput = tsrSmcs(tsrLoadIn(inputTex, p).rgb);
          let previous = abs(exposedInput - tsrSmcs(tsrLoadIn(historyTex, p).rgb));
          let resurrection = abs(exposedInput - tsrSmcs(tsrLoadIn(resurrectedTex, p).rgb));
          let matchDiff = previous - resurrection;
          totalMatchDiff += matchDiff.x + matchDiff.y + matchDiff.z;
        }
      }
      closerCount += select(0.0, 1.0, totalMatchDiff > 0.05 * 3.0 * 9.0);
    }
  }
  return closerCount > 4.0;
}
                                                                                                
                                                                                                 
                                                                                              
                                                                                              
  
                                                                                                   
                                                                                                   
                                                                                                   
                                                                                                 
                                                                                                 
fn tsrReject(inputTex: texture_2d<f32>, historyTex: texture_2d<f32>, rawTex: texture_2d<f32>,
  deltaTex: texture_2d<f32>, decimateTex: texture_2d<f32>, resurrectedTex: texture_2d<f32>,
  resurrectedRawTex: texture_2d<f32>, resurrectedDeltaTex: texture_2d<f32>,
  pixel: vec2<i32>) -> TsrRejectResult {
  var blend = tsrRejectionBlend(rawTex, deltaTex, pixel);
  let input = tsrLoadIn(inputTex, pixel).rgb;
  var history = tsrLoadIn(historyTex, pixel);
  let disoccluded = history.a < 0.5;
  let resurrection = tsrLoadIn(resurrectedTex, pixel);
  var resurrect = false;
  if (params.resurrection.x != 0u && blend.rejection < 0.5 &&
    tsrResurrectionCloser(inputTex, historyTex, resurrectedTex, pixel)) {
    let candidate = tsrRejectionBlend(resurrectedRawTex, resurrectedDeltaTex, pixel);
    if (candidate.rejection - blend.rejection > 0.1) {
      resurrect = true;
      blend = candidate;
      history = vec4<f32>(resurrection.rgb, history.a);
    }
  }
  let rejection = blend.rejection;
                                                                                        
  var boxLow = vec3<f32>(1e30);
  var boxHigh = vec3<f32>(-1e30);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let c = tsrSmcs(tsrLoadIn(inputTex, pixel + vec2<i32>(x, y)).rgb);
      boxLow = min(boxLow, c);
      boxHigh = max(boxHigh, c);
    }
  }
  let aliasingVisible = dot(boxHigh - boxLow, vec3<f32>(0.299, 0.587, 0.114)) > 0.05;
                                                          
  let freshHistory = disoccluded && !resurrect;
  let spatialAntiAlias = aliasingVisible && (rejection < 0.25 || freshHistory);
                                                                                                  
  let ratio = params.inputSize.x / params.outputSize.x;
  let theoric = 1.0 / (1.0 + TSR_HISTORY_SAMPLE_COUNT / (ratio * ratio));
  let total = select(saturate(1.0 - rejection * 4.0), 1.0, disoccluded);
  let blendFinal = max(max(theoric, 1.0 - rejection), total);
  let exposedInput = tsrAddPerceptionAdd(tsrGcsToLinear(input));
  let exposedHistory = tsrAddPerceptionAdd(tsrGcsToLinear(history.rgb));
  let guide = tsrLinearToGcs(tsrRemovePerceptionAdd(
    exposedInput * blendFinal - exposedHistory * (blendFinal - 1.0)));
                                                                                                    
                                                                                                     
                                                                                                     
                                          
  let inputUncertainty = tsrLoadIn(decimateTex, pixel).r;
  var historyUncertainty = 1.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let uncertainty = tsrLoadIn(decimateTex, pixel + vec2<i32>(x, y)).g;
      historyUncertainty = min(historyUncertainty,
        select(uncertainty, resurrection.a, resurrect && x == 0 && y == 0));
    }
  }
  let disableClamp = select(min(blend.clampBlend, min(inputUncertainty, historyUncertainty)), 0.0, freshHistory);
  let increaseValidity = select(blend.clampBlend, 0.0, freshHistory);
  let mask = (select(0.0, 1.0, spatialAntiAlias) + select(0.0, 2.0, resurrect)) * (1.0 / 255.0);
  return TsrRejectResult(vec4<f32>(guide, inputUncertainty),
    vec4<f32>(rejection, disableClamp, 1.0 - increaseValidity, mask));
}
`,Js=`@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrHistory: texture_2d<f32>;
@group(0) @binding(2) var tsrRaw: texture_2d<f32>;
@group(0) @binding(3) var tsrDelta: texture_2d<f32>;
@group(0) @binding(4) var tsrDecimate: texture_2d<f32>;
@group(0) @binding(5) var tsrResurrected: texture_2d<f32>;
@group(0) @binding(6) var tsrResurrectedRaw: texture_2d<f32>;
@group(0) @binding(7) var tsrResurrectedDelta: texture_2d<f32>;
@group(0) @binding(8) var linearSampler: sampler;
@group(0) @binding(9) var<uniform> params: TsrParams;

@fragment
fn tsr_reject_fragment(@builtin(position) position: vec4<f32>) -> TsrRejectResult {
  let p = vec2<i32>(position.xy);
  return tsrReject(tsrInput, tsrHistory, tsrRaw, tsrDelta, tsrDecimate, tsrResurrected,
    tsrResurrectedRaw, tsrResurrectedDelta, p);
}
`,Ys=`                                                                                      
                                                                                              
                                                                                                 
                                                                                                   
                                                                                                         
@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrHistory: texture_2d<f32>;
@group(0) @binding(2) var tsrMoireError: texture_2d<f32>;
@group(0) @binding(3) var tsrDecimate: texture_2d<f32>;
@group(0) @binding(4) var tsrResurrected: texture_2d<f32>;
@group(0) @binding(5) var linearSampler: sampler;
@group(0) @binding(6) var<uniform> params: TsrParams;
@group(0) @binding(7) var guideOutput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(8) var decisionOutput: texture_storage_2d<rgba8unorm, write>;

var<workgroup> rejectTileA: array<vec2<u32>, 784>;
var<workgroup> rejectTileB: array<vec2<u32>, 784>;
var<workgroup> rejectTileD: array<u32, 576>;
var<workgroup> rejectAlias: array<atomic<u32>, 8>;
var<workgroup> rejectAnyResurrect: atomic<u32>;
var<workgroup> rejectDoResurrect: u32;

fn tsrRejectPack(v: vec4<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(v.zw));
}
fn tsrRejectPack3(v: vec3<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(vec2<f32>(v.z, 0.0)));
}
fn tsrRejectUnpack(p: vec2<u32>) -> vec4<f32> {
  return vec4<f32>(unpack2x16float(p.x), unpack2x16float(p.y));
}
fn tsrRejectUnpack3(p: vec2<u32>) -> vec3<f32> {
  return vec3<f32>(unpack2x16float(p.x), unpack2x16float(p.y).x);
}
fn tsrPack111110(v: vec3<f32>) -> u32 {
  let c = clamp(v, vec3<f32>(0.0), vec3<f32>(1.0));
  return u32(round(c.x * 2047.0)) | (u32(round(c.y * 2047.0)) << 11u) | (u32(round(c.z * 1023.0)) << 22u);
}
fn tsrUnpack111110(p: u32) -> vec3<f32> {
  return vec3<f32>(
    f32(p & 2047u) * (1.0 / 2047.0),
    f32((p >> 11u) & 2047u) * (1.0 / 2047.0),
    f32(p >> 22u) * (1.0 / 1023.0),
  );
}
fn tsrDivMod(n: u32, width: u32, mul: u32) -> vec2<i32> {
  let y = (n * mul) >> 16u;
  return vec2<i32>(i32(n - y * width), i32(y));
}
fn tsrLoadCandidate(p: vec2<i32>, useResurrect: bool) -> vec3<f32> {
  if (useResurrect) { return tsrSmcs(tsrLoadIn(tsrResurrected, p).rgb); }
  return tsrSmcs(tsrLoadIn(tsrHistory, p).rgb);
}

struct TsrPackedPair {
  a: vec2<u32>,
  b: vec2<u32>,
};
struct TsrStep2Packed {
  a: vec2<u32>,
  b: vec2<u32>,
  d: u32,
};
                                                                                                                     
struct TsrStep3Packed {
  blur: vec2<u32>,
  tv: vec2<u32>,
  filtHist: vec2<u32>,
  boxSize: vec2<u32>,
};

fn tsrStep1Pixel(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>, recordAlias: bool) -> TsrPackedPair {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 28;
  let y1 = clamp(ly, minL.y, maxL.y) * 28;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 28;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = tsrRejectUnpack3(rejectTileA[u32(y0 + x0)]);
  var b = tsrRejectUnpack3(rejectTileB[u32(y0 + x0)]);
  var inLo = a; var inHi = a; var hiLo = b; var hiHi = b;

  a = tsrRejectUnpack3(rejectTileA[u32(y0 + x1)]); b = tsrRejectUnpack3(rejectTileB[u32(y0 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y0 + x2)]); b = tsrRejectUnpack3(rejectTileB[u32(y0 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  a = tsrRejectUnpack3(rejectTileA[u32(y1 + x0)]); b = tsrRejectUnpack3(rejectTileB[u32(y1 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  let cA = tsrRejectUnpack3(rejectTileA[u32(y1 + x1)]); let cB = tsrRejectUnpack3(rejectTileB[u32(y1 + x1)]);
  inLo = min(inLo, cA); inHi = max(inHi, cA); hiLo = min(hiLo, cB); hiHi = max(hiHi, cB);
  a = tsrRejectUnpack3(rejectTileA[u32(y1 + x2)]); b = tsrRejectUnpack3(rejectTileB[u32(y1 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  a = tsrRejectUnpack3(rejectTileA[u32(y2 + x0)]); b = tsrRejectUnpack3(rejectTileB[u32(y2 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y2 + x1)]); b = tsrRejectUnpack3(rejectTileB[u32(y2 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y2 + x2)]); b = tsrRejectUnpack3(rejectTileB[u32(y2 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  if (recordAlias && lx >= 6 && lx <= 21 && ly >= 6 && ly <= 21) {
    if (dot(inHi - inLo, vec3<f32>(0.299, 0.587, 0.114)) > 0.05) {
      let ci = u32((ly - 6) * 16 + (lx - 6));
      atomicOr(&rejectAlias[ci >> 5u], 1u << (ci & 31u));
    }
  }
  return TsrPackedPair(tsrRejectPack3(tsrFastClamp(cB, inLo, inHi)), tsrRejectPack3(tsrFastClamp(cA, hiLo, hiHi)));
}

fn tsrStep2Pixel(
  lx: i32,
  ly: i32,
  tileOrigin: vec2<i32>,
  minL: vec2<i32>,
  maxL: vec2<i32>,
  useResurrect: bool,
) -> TsrStep2Packed {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 28;
  let y1 = clamp(ly, minL.y, maxL.y) * 28;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 28;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = tsrRejectUnpack3(rejectTileA[u32(y0 + x0)]);
  var b = tsrRejectUnpack3(rejectTileB[u32(y0 + x0)]);
  var inLo = a; var inHi = a; var hiLo = b; var hiHi = b;

  a = tsrRejectUnpack3(rejectTileA[u32(y0 + x1)]); b = tsrRejectUnpack3(rejectTileB[u32(y0 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y0 + x2)]); b = tsrRejectUnpack3(rejectTileB[u32(y0 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  a = tsrRejectUnpack3(rejectTileA[u32(y1 + x0)]); b = tsrRejectUnpack3(rejectTileB[u32(y1 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y1 + x1)]); b = tsrRejectUnpack3(rejectTileB[u32(y1 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y1 + x2)]); b = tsrRejectUnpack3(rejectTileB[u32(y1 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  a = tsrRejectUnpack3(rejectTileA[u32(y2 + x0)]); b = tsrRejectUnpack3(rejectTileB[u32(y2 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y2 + x1)]); b = tsrRejectUnpack3(rejectTileB[u32(y2 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = tsrRejectUnpack3(rejectTileA[u32(y2 + x2)]); b = tsrRejectUnpack3(rejectTileB[u32(y2 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  let p = tileOrigin + vec2<i32>(lx, ly);
  let ownA = tsrSmcs(tsrLoadIn(tsrInput, p).rgb);
  let ownB = tsrLoadCandidate(p, useResurrect);
  let s2A = tsrFastClamp(ownA, inLo, inHi);
  let s2B = tsrFastClamp(ownB, hiLo, hiHi);
  return TsrStep2Packed(tsrRejectPack3(s2A), tsrRejectPack3(s2B), tsrPack111110(abs(ownA - s2A)));
}

fn tsrStep3Pixel(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> TsrStep3Packed {
  let cy0 = clamp(ly - 1, minL.y, maxL.y);
  let cy1 = clamp(ly, minL.y, maxL.y);
  let cy2 = clamp(ly + 1, minL.y, maxL.y);
  let cx0 = clamp(lx - 1, minL.x, maxL.x);
  let cx1 = clamp(lx, minL.x, maxL.x);
  let cx2 = clamp(lx + 1, minL.x, maxL.x);

  let y0 = cy0 * 28; let y1 = cy1 * 28; let y2 = cy2 * 28;
  let dy0 = clamp(cy0 - 2, 0, 23) * 24;
  let dy1 = clamp(cy1 - 2, 0, 23) * 24;
  let dy2 = clamp(cy2 - 2, 0, 23) * 24;
  let dx0 = clamp(cx0 - 2, 0, 23);
  let dx1 = clamp(cx1 - 2, 0, 23);
  let dx2 = clamp(cx2 - 2, 0, 23);

                                
  var c = tsrRejectUnpack3(rejectTileA[u32(y0 + cx0)]);
  var cLo = c; var cHi = c; var sumC = c; var cornerC = c;
  var cornerH = tsrRejectUnpack3(rejectTileB[u32(y0 + cx0)]);
  var sumD = tsrUnpack111110(rejectTileD[u32(dy0 + dx0)]);

  c = tsrRejectUnpack3(rejectTileA[u32(y0 + cx2)]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += tsrRejectUnpack3(rejectTileB[u32(y0 + cx2)]);
  sumD += tsrUnpack111110(rejectTileD[u32(dy0 + dx2)]);

  c = tsrRejectUnpack3(rejectTileA[u32(y2 + cx0)]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += tsrRejectUnpack3(rejectTileB[u32(y2 + cx0)]);
  sumD += tsrUnpack111110(rejectTileD[u32(dy2 + dx0)]);

  c = tsrRejectUnpack3(rejectTileA[u32(y2 + cx2)]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += tsrRejectUnpack3(rejectTileB[u32(y2 + cx2)]);
  sumD += tsrUnpack111110(rejectTileD[u32(dy2 + dx2)]);

                             
  c = tsrRejectUnpack3(rejectTileA[u32(y0 + cx1)]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; var edgeC = c;
  var edgeH = tsrRejectUnpack3(rejectTileB[u32(y0 + cx1)]);
  sumD += tsrUnpack111110(rejectTileD[u32(dy0 + dx1)]);

  c = tsrRejectUnpack3(rejectTileA[u32(y1 + cx0)]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += tsrRejectUnpack3(rejectTileB[u32(y1 + cx0)]);
  sumD += tsrUnpack111110(rejectTileD[u32(dy1 + dx0)]);

  c = tsrRejectUnpack3(rejectTileA[u32(y1 + cx2)]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += tsrRejectUnpack3(rejectTileB[u32(y1 + cx2)]);
  sumD += tsrUnpack111110(rejectTileD[u32(dy1 + dx2)]);

  c = tsrRejectUnpack3(rejectTileA[u32(y2 + cx1)]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += tsrRejectUnpack3(rejectTileB[u32(y2 + cx1)]);
  sumD += tsrUnpack111110(rejectTileD[u32(dy2 + dx1)]);

                             
  let c11 = tsrRejectUnpack3(rejectTileA[u32(y1 + cx1)]);
  let h11 = tsrRejectUnpack3(rejectTileB[u32(y1 + cx1)]);
  let d11 = tsrUnpack111110(rejectTileD[u32(dy1 + dx1)]);
  cLo = min(cLo, c11); cHi = max(cHi, c11); sumC += c11; sumD += d11;

  let blur = cornerC * 0.0625 + edgeC * 0.125 + c11 * 0.25;
  let filtHist = cornerH * 0.0625 + edgeH * 0.125 + h11 * 0.25;
  let tv = min(abs(1.125 * d11 - 0.125 * sumD), abs(1.125 * c11 - 0.125 * sumC));
  return TsrStep3Packed(tsrRejectPack3(blur), tsrRejectPack3(tv), tsrRejectPack3(filtHist), tsrRejectPack3(cHi - cLo));
}

fn tsrStep4Pixel(
  lx: i32,
  ly: i32,
  tileOrigin: vec2<i32>,
  minL: vec2<i32>,
  maxL: vec2<i32>,
  s3Blur: vec2<u32>,
  s3FiltHist: vec2<u32>,
  s3BoxSize: vec2<u32>,
  useMoire: bool,
) -> TsrPackedPair {
  let error = vec3<f32>(TSR_QUANTIZATION_ERROR);
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 28;
  let y1 = clamp(ly, minL.y, maxL.y) * 28;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 28;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

                
  var b = tsrRejectUnpack3(rejectTileA[u32(y0 + x0)]);
  var boxLow = b; var boxHigh = b;
  var cornerT = tsrRejectUnpack3(rejectTileB[u32(y0 + x0)]);
  b = tsrRejectUnpack3(rejectTileA[u32(y0 + x2)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  cornerT += tsrRejectUnpack3(rejectTileB[u32(y0 + x2)]);
  b = tsrRejectUnpack3(rejectTileA[u32(y2 + x0)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  cornerT += tsrRejectUnpack3(rejectTileB[u32(y2 + x0)]);
  b = tsrRejectUnpack3(rejectTileA[u32(y2 + x2)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  cornerT += tsrRejectUnpack3(rejectTileB[u32(y2 + x2)]);

              
  b = tsrRejectUnpack3(rejectTileA[u32(y0 + x1)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  var edgeT = tsrRejectUnpack3(rejectTileB[u32(y0 + x1)]);
  b = tsrRejectUnpack3(rejectTileA[u32(y1 + x0)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  edgeT += tsrRejectUnpack3(rejectTileB[u32(y1 + x0)]);
  b = tsrRejectUnpack3(rejectTileA[u32(y1 + x2)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  edgeT += tsrRejectUnpack3(rejectTileB[u32(y1 + x2)]);
  b = tsrRejectUnpack3(rejectTileA[u32(y2 + x1)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  edgeT += tsrRejectUnpack3(rejectTileB[u32(y2 + x1)]);

               
  b = tsrRejectUnpack3(rejectTileA[u32(y1 + x1)]);
  boxLow = min(boxLow, b); boxHigh = max(boxHigh, b);
  let variation = cornerT * 0.0625 + edgeT * 0.125 + tsrRejectUnpack3(rejectTileB[u32(y1 + x1)]) * 0.25;

  let inputBoxSize = tsrRejectUnpack3(s3BoxSize);
  var clampError = max(error, variation);
  clampError = max(clampError, inputBoxSize * (TSR_FILTERING_WEIGHT * 0.25));
  clampError = clampError + error;
  boxLow = boxLow - clampError;
  boxHigh = boxHigh + clampError;
  let moireError = select(0.0, tsrLoadIn(tsrMoireError, tileOrigin + vec2<i32>(lx, ly)).r, useMoire);
  let moireSize = vec3<f32>(TSR_MOIRE_LUMA_TO_CHANNEL * moireError);
  let filteredHistory = tsrRejectUnpack3(s3FiltHist);
  let filteredInput = tsrRejectUnpack3(s3Blur);
  let clampedFiltered = tsrFastClamp(
    filteredHistory,
    min(boxLow, boxHigh - moireSize),
    max(boxHigh, boxLow + moireSize),
  );
  let clampedEnergy = abs(clampedFiltered - filteredHistory);
  let energySum = clampedEnergy.x + clampedEnergy.y + clampedEnergy.z;
  let energyAmount = select(vec3<f32>(0.0), clampedEnergy / energySum, energySum > 0.0);
  var boxSize = inputBoxSize * TSR_FILTERING_WEIGHT + error * (2.0 * TSR_FILTERING_WEIGHT);
  boxSize = max(boxSize, energyAmount * (TSR_FILTERING_WEIGHT * 3.0 * moireError));
  let delta = max(abs(filteredInput - filteredHistory), boxSize);
  let factor = saturate(vec3<f32>(1.0) - clampedEnergy / delta);
  return TsrPackedPair(tsrRejectPack(vec4<f32>(clampedEnergy, tsrMin3(factor))), tsrRejectPack3(delta));
}

fn tsrStep5aPixel(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> vec2<u32> {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 28;
  let y1 = clamp(ly, minL.y, maxL.y) * 28;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 28;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = tsrRejectUnpack(rejectTileA[u32(y0 + x0)]);
  var b = tsrRejectUnpack(rejectTileA[u32(y1 + x0)]);
  var c = tsrRejectUnpack(rejectTileA[u32(y2 + x0)]);
  var lows = min(a, min(b, c));
  var highs = max(a, max(b, c));
  let mid0 = tsrMedian3(a, b, c);

  a = tsrRejectUnpack(rejectTileA[u32(y0 + x1)]);
  b = tsrRejectUnpack(rejectTileA[u32(y1 + x1)]);
  c = tsrRejectUnpack(rejectTileA[u32(y2 + x1)]);
  lows = max(lows, min(a, min(b, c)));
  highs = min(highs, max(a, max(b, c)));
  let mid1 = tsrMedian3(a, b, c);

  a = tsrRejectUnpack(rejectTileA[u32(y0 + x2)]);
  b = tsrRejectUnpack(rejectTileA[u32(y1 + x2)]);
  c = tsrRejectUnpack(rejectTileA[u32(y2 + x2)]);
  lows = max(lows, min(a, min(b, c)));
  highs = min(highs, max(a, max(b, c)));
  let mid2 = tsrMedian3(a, b, c);
  return tsrRejectPack(tsrMedian3(lows, tsrMedian3(mid0, mid1, mid2), highs));
}

fn tsrStep5bPixel(clx: i32, cly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> TsrBlend {
  let y0 = clamp(cly - 1, minL.y, maxL.y) * 28;
  let y1 = clamp(cly, minL.y, maxL.y) * 28;
  let y2 = clamp(cly + 1, minL.y, maxL.y) * 28;
  let x0 = clamp(clx - 1, minL.x, maxL.x);
  let x1 = clamp(clx, minL.x, maxL.x);
  let x2 = clamp(clx + 1, minL.x, maxL.x);

  var m = tsrRejectUnpack(rejectTileA[u32(y0 + x0)]);
  var energy = m.rgb; var clampBlend = m.a;
  m = tsrRejectUnpack(rejectTileA[u32(y0 + x1)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = tsrRejectUnpack(rejectTileA[u32(y0 + x2)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = tsrRejectUnpack(rejectTileA[u32(y1 + x0)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = tsrRejectUnpack(rejectTileA[u32(y1 + x1)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = tsrRejectUnpack(rejectTileA[u32(y1 + x2)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = tsrRejectUnpack(rejectTileA[u32(y2 + x0)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = tsrRejectUnpack(rejectTileA[u32(y2 + x1)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  m = tsrRejectUnpack(rejectTileA[u32(y2 + x2)]); energy = max(energy, m.rgb); clampBlend = min(clampBlend, m.a);
  let delta = tsrRejectUnpack3(rejectTileB[u32(y1 + x1)]);
  return TsrBlend(tsrMin3(saturate(vec3<f32>(1.0) - energy / delta)), clampBlend);
}

fn tsrCooperativeCloser(groupOrigin: vec2<i32>, local: vec2<i32>, lane: u32, checkSelf: bool) -> bool {
  let diffOrigin = groupOrigin - vec2<i32>(2);
  let d0 = tsrDivMod(lane, 20u, 3277u);
  let p0 = diffOrigin + d0;
  let in0 = tsrSmcs(tsrLoadIn(tsrInput, p0).rgb);
  let diff0 = abs(in0 - tsrSmcs(tsrLoadIn(tsrHistory, p0).rgb)) - abs(in0 - tsrSmcs(tsrLoadIn(tsrResurrected, p0).rgb));
  rejectTileD[lane] = bitcast<u32>(diff0.x + diff0.y + diff0.z);
  let n1 = lane + 256u;
  if (n1 < 400u) {
    let d1 = tsrDivMod(n1, 20u, 3277u);
    let p1 = diffOrigin + d1;
    let in1 = tsrSmcs(tsrLoadIn(tsrInput, p1).rgb);
    let diff1 = abs(in1 - tsrSmcs(tsrLoadIn(tsrHistory, p1).rgb)) - abs(in1 - tsrSmcs(tsrLoadIn(tsrResurrected, p1).rgb));
    rejectTileD[n1] = bitcast<u32>(diff1.x + diff1.y + diff1.z);
  }
  workgroupBarrier();

  let s0c = tsrDivMod(lane, 18u, 3641u) + vec2<i32>(1);
  let ry0 = (s0c.y - 1) * 20;
  let ry1 = s0c.y * 20;
  let ry2 = (s0c.y + 1) * 20;
  let sum0 =
    bitcast<f32>(rejectTileD[u32(ry0 + s0c.x - 1)]) + bitcast<f32>(rejectTileD[u32(ry0 + s0c.x)]) + bitcast<f32>(rejectTileD[u32(ry0 + s0c.x + 1)]) +
    bitcast<f32>(rejectTileD[u32(ry1 + s0c.x - 1)]) + bitcast<f32>(rejectTileD[u32(ry1 + s0c.x)]) + bitcast<f32>(rejectTileD[u32(ry1 + s0c.x + 1)]) +
    bitcast<f32>(rejectTileD[u32(ry2 + s0c.x - 1)]) + bitcast<f32>(rejectTileD[u32(ry2 + s0c.x)]) + bitcast<f32>(rejectTileD[u32(ry2 + s0c.x + 1)]);
  rejectTileA[lane].x = select(0u, 1u, sum0 > 1.35);
  let m1 = lane + 256u;
  if (m1 < 324u) {
    let s1c = tsrDivMod(m1, 18u, 3641u) + vec2<i32>(1);
    let qy0 = (s1c.y - 1) * 20;
    let qy1 = s1c.y * 20;
    let qy2 = (s1c.y + 1) * 20;
    let sum1 =
      bitcast<f32>(rejectTileD[u32(qy0 + s1c.x - 1)]) + bitcast<f32>(rejectTileD[u32(qy0 + s1c.x)]) + bitcast<f32>(rejectTileD[u32(qy0 + s1c.x + 1)]) +
      bitcast<f32>(rejectTileD[u32(qy1 + s1c.x - 1)]) + bitcast<f32>(rejectTileD[u32(qy1 + s1c.x)]) + bitcast<f32>(rejectTileD[u32(qy1 + s1c.x + 1)]) +
      bitcast<f32>(rejectTileD[u32(qy2 + s1c.x - 1)]) + bitcast<f32>(rejectTileD[u32(qy2 + s1c.x)]) + bitcast<f32>(rejectTileD[u32(qy2 + s1c.x + 1)]);
    rejectTileA[m1].x = select(0u, 1u, sum1 > 1.35);
  }
  workgroupBarrier();
  if (!checkSelf) { return false; }
  let cx = local.x + 1;
  let cy = local.y + 1;
  let cy0 = (cy - 1) * 18;
  let cy1 = cy * 18;
  let cy2 = (cy + 1) * 18;
  let count =
    rejectTileA[u32(cy0 + cx - 1)].x + rejectTileA[u32(cy0 + cx)].x + rejectTileA[u32(cy0 + cx + 1)].x +
    rejectTileA[u32(cy1 + cx - 1)].x + rejectTileA[u32(cy1 + cx)].x + rejectTileA[u32(cy1 + cx + 1)].x +
    rejectTileA[u32(cy2 + cx - 1)].x + rejectTileA[u32(cy2 + cx)].x + rejectTileA[u32(cy2 + cx + 1)].x;
  return count > 4u;
}

@compute @workgroup_size(16, 16)
fn tsr_reject_fused(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let groupOrigin = vec2<i32>(group.xy * 16u);
  let tileOrigin = groupOrigin - vec2<i32>(6);
  let coreLocal = vec2<i32>(local.xy);
  let inside = all(id.xy < vec2<u32>(params.inputSize));
  let pixel = vec2<i32>(id.xy);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(27), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  if (lane < 8u) { atomicStore(&rejectAlias[lane], 0u); }
  if (lane == 0u) {
    atomicStore(&rejectAnyResurrect, 0u);
    rejectDoResurrect = 0u;
  }

  var blend = TsrBlend(0.0, 1.0);
  var resurrection = vec4<f32>(0.0, 0.0, 0.0, -1.0);
  var closer = false;
  var resurrect = false;

  for (var passIdx = 0u; passIdx < 2u; passIdx++) {
    let useResurrect = passIdx == 1u;
    let useMoire = passIdx == 0u;

                                                                    
    let p0_0 = tileOrigin + tsrDivMod(lane, 28u, 2341u);
    rejectTileA[lane] = tsrRejectPack3(tsrSmcs(tsrLoadIn(tsrInput, p0_0).rgb));
    rejectTileB[lane] = tsrRejectPack3(tsrLoadCandidate(p0_0, useResurrect));
    let n0_1 = lane + 256u;
    let p0_1 = tileOrigin + tsrDivMod(n0_1, 28u, 2341u);
    rejectTileA[n0_1] = tsrRejectPack3(tsrSmcs(tsrLoadIn(tsrInput, p0_1).rgb));
    rejectTileB[n0_1] = tsrRejectPack3(tsrLoadCandidate(p0_1, useResurrect));
    let n0_2 = lane + 512u;
    let p0_2 = tileOrigin + tsrDivMod(n0_2, 28u, 2341u);
    rejectTileA[n0_2] = tsrRejectPack3(tsrSmcs(tsrLoadIn(tsrInput, p0_2).rgb));
    rejectTileB[n0_2] = tsrRejectPack3(tsrLoadCandidate(p0_2, useResurrect));
    let n0_3 = lane + 768u;
    if (n0_3 < 784u) {
      let p0_3 = tileOrigin + tsrDivMod(n0_3, 28u, 2341u);
      rejectTileA[n0_3] = tsrRejectPack3(tsrSmcs(tsrLoadIn(tsrInput, p0_3).rgb));
      rejectTileB[n0_3] = tsrRejectPack3(tsrLoadCandidate(p0_3, useResurrect));
    }
    workgroupBarrier();

                                                                   
    let c1_0 = tsrDivMod(lane, 26u, 2521u) + vec2<i32>(1);
    let r1_0 = tsrStep1Pixel(c1_0.x, c1_0.y, minL, maxL, useMoire);
    let c1_1 = tsrDivMod(lane + 256u, 26u, 2521u) + vec2<i32>(1);
    let r1_1 = tsrStep1Pixel(c1_1.x, c1_1.y, minL, maxL, useMoire);
    let n1_2 = lane + 512u;
    var c1_2 = vec2<i32>(0);
    var r1_2 = TsrPackedPair(vec2<u32>(0u), vec2<u32>(0u));
    if (n1_2 < 676u) {
      c1_2 = tsrDivMod(n1_2, 26u, 2521u) + vec2<i32>(1);
      r1_2 = tsrStep1Pixel(c1_2.x, c1_2.y, minL, maxL, useMoire);
    }
    workgroupBarrier();
    let i1_0 = u32(c1_0.y * 28 + c1_0.x);
    rejectTileA[i1_0] = r1_0.a; rejectTileB[i1_0] = r1_0.b;
    let i1_1 = u32(c1_1.y * 28 + c1_1.x);
    rejectTileA[i1_1] = r1_1.a; rejectTileB[i1_1] = r1_1.b;
    if (n1_2 < 676u) {
      let i1_2 = u32(c1_2.y * 28 + c1_2.x);
      rejectTileA[i1_2] = r1_2.a; rejectTileB[i1_2] = r1_2.b;
    }
    workgroupBarrier();

                                                                                        
    let c2_0 = tsrDivMod(lane, 24u, 2731u) + vec2<i32>(2);
    let r2_0 = tsrStep2Pixel(c2_0.x, c2_0.y, tileOrigin, minL, maxL, useResurrect);
    let c2_1 = tsrDivMod(lane + 256u, 24u, 2731u) + vec2<i32>(2);
    let r2_1 = tsrStep2Pixel(c2_1.x, c2_1.y, tileOrigin, minL, maxL, useResurrect);
    let n2_2 = lane + 512u;
    var c2_2 = vec2<i32>(0);
    var r2_2 = TsrStep2Packed(vec2<u32>(0u), vec2<u32>(0u), 0u);
    if (n2_2 < 576u) {
      c2_2 = tsrDivMod(n2_2, 24u, 2731u) + vec2<i32>(2);
      r2_2 = tsrStep2Pixel(c2_2.x, c2_2.y, tileOrigin, minL, maxL, useResurrect);
    }
    workgroupBarrier();
    let i2_0 = u32(c2_0.y * 28 + c2_0.x);
    rejectTileA[i2_0] = r2_0.a; rejectTileB[i2_0] = r2_0.b; rejectTileD[lane] = r2_0.d;
    let i2_1 = u32(c2_1.y * 28 + c2_1.x);
    rejectTileA[i2_1] = r2_1.a; rejectTileB[i2_1] = r2_1.b; rejectTileD[lane + 256u] = r2_1.d;
    if (n2_2 < 576u) {
      let i2_2 = u32(c2_2.y * 28 + c2_2.x);
      rejectTileA[i2_2] = r2_2.a; rejectTileB[i2_2] = r2_2.b; rejectTileD[n2_2] = r2_2.d;
    }
    workgroupBarrier();

                                                                              
    let c3_0 = tsrDivMod(lane, 22u, 2979u) + vec2<i32>(3);
    let r3_0 = tsrStep3Pixel(c3_0.x, c3_0.y, minL, maxL);
    let n3_1 = lane + 256u;
    var c3_1 = vec2<i32>(0);
    var r3_1 = TsrStep3Packed(vec2<u32>(0u), vec2<u32>(0u), vec2<u32>(0u), vec2<u32>(0u));
    if (n3_1 < 484u) {
      c3_1 = tsrDivMod(n3_1, 22u, 2979u) + vec2<i32>(3);
      r3_1 = tsrStep3Pixel(c3_1.x, c3_1.y, minL, maxL);
    }
    workgroupBarrier();
    let i3_0 = u32(c3_0.y * 28 + c3_0.x);
    rejectTileA[i3_0] = r3_0.blur; rejectTileB[i3_0] = r3_0.tv;
    if (n3_1 < 484u) {
      let i3_1 = u32(c3_1.y * 28 + c3_1.x);
      rejectTileA[i3_1] = r3_1.blur; rejectTileB[i3_1] = r3_1.tv;
    }
    workgroupBarrier();

                                                                                    
    let in4_0 = c3_0.x >= 4 && c3_0.x <= 23 && c3_0.y >= 4 && c3_0.y <= 23;
    var r4_0 = TsrPackedPair(vec2<u32>(0u), vec2<u32>(0u));
    if (in4_0) { r4_0 = tsrStep4Pixel(c3_0.x, c3_0.y, tileOrigin, minL, maxL, r3_0.blur, r3_0.filtHist, r3_0.boxSize, useMoire); }
    let in4_1 = n3_1 < 484u && c3_1.x >= 4 && c3_1.x <= 23 && c3_1.y >= 4 && c3_1.y <= 23;
    var r4_1 = TsrPackedPair(vec2<u32>(0u), vec2<u32>(0u));
    if (in4_1) { r4_1 = tsrStep4Pixel(c3_1.x, c3_1.y, tileOrigin, minL, maxL, r3_1.blur, r3_1.filtHist, r3_1.boxSize, useMoire); }
    workgroupBarrier();
    if (in4_0) { rejectTileA[i3_0] = r4_0.a; rejectTileB[i3_0] = r4_0.b; }
    if (in4_1) {
      let i3_1 = u32(c3_1.y * 28 + c3_1.x);
      rejectTileA[i3_1] = r4_1.a; rejectTileB[i3_1] = r4_1.b;
    }
    workgroupBarrier();

                                                    
    let c5_0 = tsrDivMod(lane, 18u, 3641u) + vec2<i32>(5);
    let r5_0 = tsrStep5aPixel(c5_0.x, c5_0.y, minL, maxL);
    let n5_1 = lane + 256u;
    var c5_1 = vec2<i32>(0);
    var r5_1 = vec2<u32>(0u);
    if (n5_1 < 324u) {
      c5_1 = tsrDivMod(n5_1, 18u, 3641u) + vec2<i32>(5);
      r5_1 = tsrStep5aPixel(c5_1.x, c5_1.y, minL, maxL);
    }
    workgroupBarrier();
    rejectTileA[u32(c5_0.y * 28 + c5_0.x)] = r5_0;
    if (n5_1 < 324u) { rejectTileA[u32(c5_1.y * 28 + c5_1.x)] = r5_1; }
    workgroupBarrier();

                                                             
    let measured = tsrStep5bPixel(coreLocal.x + 6, coreLocal.y + 6, minL, maxL);

    if (passIdx == 0u) {
      blend = measured;
      var candidatePixel = false;
      if (inside && params.resurrection.x != 0u && blend.rejection < 0.5) {
        resurrection = tsrLoadIn(tsrResurrected, pixel);
        if (resurrection.a >= 0.0) {
          candidatePixel = true;
          atomicOr(&rejectAnyResurrect, 1u);
        }
      }
      workgroupBarrier();
      if (lane == 0u) { rejectDoResurrect = atomicLoad(&rejectAnyResurrect); }
      workgroupBarrier();
      if (workgroupUniformLoad(&rejectDoResurrect) == 0u) { break; }

      closer = tsrCooperativeCloser(groupOrigin, coreLocal, lane, candidatePixel);
      if (lane == 0u) { atomicStore(&rejectAnyResurrect, 0u); }
      workgroupBarrier();
      if (closer) { atomicOr(&rejectAnyResurrect, 1u); }
      workgroupBarrier();
      if (lane == 0u) { rejectDoResurrect = atomicLoad(&rejectAnyResurrect); }
      workgroupBarrier();
      if (workgroupUniformLoad(&rejectDoResurrect) == 0u) { break; }
    } else {
      if (closer && measured.rejection - blend.rejection > 0.1) {
        resurrect = true;
        blend = measured;
      }
    }
  }

  let decOrigin = groupOrigin - vec2<i32>(1);
  let dc0 = tsrDivMod(lane, 18u, 3641u);
  rejectTileD[lane] = pack4x8unorm(vec4<f32>(tsrLoadIn(tsrDecimate, decOrigin + dc0).rg, 0.0, 0.0));
  let dn1 = lane + 256u;
  if (dn1 < 324u) {
    let dc1 = tsrDivMod(dn1, 18u, 3641u);
    rejectTileD[dn1] = pack4x8unorm(vec4<f32>(tsrLoadIn(tsrDecimate, decOrigin + dc1).rg, 0.0, 0.0));
  }
  workgroupBarrier();

  if (!inside) { return; }
  let input = tsrLoadIn(tsrInput, pixel).rgb;
  let rawHistory = tsrLoadIn(tsrHistory, pixel);
  let disoccluded = rawHistory.a < 0.5;
  let historyRgb = select(rawHistory.rgb, resurrection.rgb, resurrect);
  let rejection = blend.rejection;
  let aliasingVisible = (atomicLoad(&rejectAlias[lane >> 5u]) & (1u << (lane & 31u))) != 0u;
  let freshHistory = disoccluded && !resurrect;
  let spatialAntiAlias = aliasingVisible && (rejection < 0.25 || freshHistory);
  let ratio = params.inputSize.x / params.outputSize.x;
  let theoric = 1.0 / (1.0 + TSR_HISTORY_SAMPLE_COUNT / (ratio * ratio));
  let total = select(saturate(1.0 - rejection * 4.0), 1.0, disoccluded);
  let blendFinal = max(max(theoric, 1.0 - rejection), total);
  let exposedInput = tsrAddPerceptionAdd(tsrGcsToLinear(input));
  let exposedHistory = tsrAddPerceptionAdd(tsrGcsToLinear(historyRgb));
  let guide = tsrLinearToGcs(tsrRemovePerceptionAdd(
    exposedInput * blendFinal - exposedHistory * (blendFinal - 1.0)));

  let dx = coreLocal.x + 1;
  let dy = coreLocal.y + 1;
  let dr0 = (dy - 1) * 18;
  let dr1 = dy * 18;
  let dr2 = (dy + 1) * 18;
  let centerDec = unpack4x8unorm(rejectTileD[u32(dr1 + dx)]);
  let inputUncertainty = centerDec.r;
  var historyUncertainty = select(centerDec.g, resurrection.a, resurrect);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr0 + dx - 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr0 + dx)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr0 + dx + 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr1 + dx - 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr1 + dx + 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr2 + dx - 1)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr2 + dx)]).g);
  historyUncertainty = min(historyUncertainty, unpack4x8unorm(rejectTileD[u32(dr2 + dx + 1)]).g);

  let disableClamp = select(min(blend.clampBlend, min(inputUncertainty, historyUncertainty)), 0.0, freshHistory);
  let increaseValidity = select(blend.clampBlend, 0.0, freshHistory);
  let mask = (select(0.0, 1.0, spatialAntiAlias) + select(0.0, 2.0, resurrect)) * (1.0 / 255.0);
  textureStore(guideOutput, pixel, vec4<f32>(guide, inputUncertainty));
  textureStore(decisionOutput, pixel, vec4<f32>(rejection, disableClamp, 1.0 - increaseValidity, mask));
}
`,Xs=`@group(0) @binding(0) var tsrHistory: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;
@group(0) @binding(3) var resolveOutput: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn tsr_resolve(@builtin(global_invocation_id) id: vec3<u32>) {
  if (any(id.xy >= vec2<u32>(params.outputSize))) { return; }
  let p = vec2<i32>(id.xy);
  textureStore(resolveOutput, p, tsrResolveHistory(p));
}
`,Zs=`                                                                                              
                                                                                          
                                                                                          
                                                                                               
                                                                                                  
                                                                     
const TSR_MN_B: f32 = 1.0 / 3.0;
const TSR_MN_C: f32 = 1.0 / 3.0;
const TSR_RESOLVE_MAX_10_BIT: f32 = 64512.0;

                                                                               
fn tsrMitchellNetravali(d: f32) -> f32 {
  if (d < 1.0) {
    return (6.0 - 2.0*TSR_MN_B)/6.0 + d*d*((-18.0 + 12.0*TSR_MN_B + 6.0*TSR_MN_C)/6.0
      + d*(12.0 - 9.0*TSR_MN_B - 6.0*TSR_MN_C)/6.0);
  }
  if (d < 2.0) {
    return (8.0*TSR_MN_B + 24.0*TSR_MN_C)/6.0 + d*((-12.0*TSR_MN_B - 48.0*TSR_MN_C)/6.0
      + d*((6.0*TSR_MN_B + 30.0*TSR_MN_C)/6.0 + d*(-TSR_MN_B - 6.0*TSR_MN_C)/6.0));
  }
  return 0.0;
}

fn tsrResolveHistory(pixel: vec2<i32>) -> vec4<f32> {
  let historySize = vec2<f32>(textureDimensions(tsrHistory));
                                                                                          
  let position = (vec2<f32>(pixel) + 0.5) * historySize / params.outputSize;
  let topLeft = floor(position + (0.5 - 2.0)) + 0.5;
  var color = vec4<f32>(0.0);
  var weight = 0.0;
  var low = vec4<f32>(3.0e38);
  var high = vec4<f32>(0.0);
  for (var x = 0; x < 4; x++) {
    for (var y = 0; y < 4; y++) {
      let samplePosition = topLeft + vec2<f32>(f32(x), f32(y));
      let texel = clamp(vec2<i32>(floor(samplePosition)), vec2<i32>(0), vec2<i32>(historySize) - 1);
      let sample = textureLoad(tsrHistory, texel, 0);
      let offset = abs(samplePosition - position);
      let w = tsrMitchellNetravali(offset.x) * tsrMitchellNetravali(offset.y) * tsrHdrWeight4(sample.rgb, params.flicker.z);
      low = min(low, sample);
      high = max(high, sample);
      color += w * sample;
      weight += w;
    }
  }
                                             
  let resolved = select(vec4<f32>(0.0), color / weight, weight != 0.0);
  return clamp(clamp(resolved, low, high), vec4<f32>(0.0), vec4<f32>(TSR_RESOLVE_MAX_10_BIT));
}
`,Qs=`@group(0) @binding(0) var tsrHistory: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> params: TsrParams;

@fragment
fn tsr_resolve_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  return tsrResolveHistory(vec2<i32>(position.xy));
}
`,$s=`                                                                                                     
                                                                                      
                                                                               
@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrHistory: texture_2d<f32>;
@group(0) @binding(2) var tsrClampEnergy: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<uniform> params: TsrParams;
@group(0) @binding(5) var clampedInput: texture_storage_2d<rgba16float, write>;
@group(0) @binding(6) var clampedHistory: texture_storage_2d<rgba16float, write>;

var<workgroup> rrcTileA: array<vec2<u32>, 400>;
var<workgroup> rrcTileB: array<vec2<u32>, 400>;
var<workgroup> rrcAnyNeed: atomic<u32>;
var<workgroup> rrcDoWork: u32;

fn rrcPack3(v: vec3<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(vec2<f32>(v.z, 0.0)));
}
fn rrcUnpack3(p: vec2<u32>) -> vec3<f32> {
  return vec3<f32>(unpack2x16float(p.x), unpack2x16float(p.y).x);
}
fn rrcDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn rrcDivMod28(n: u32) -> vec2<i32> {
  let y = (n * 2341u) >> 16u;
  return vec2<i32>(i32(n - y * 28u), i32(y));
}
fn rrcRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}
fn rrcHasEnergy(pos: vec2<i32>) -> bool {
  let e = tsrLoadIn(tsrClampEnergy, pos).rgb;
  return max(e.x, max(e.y, e.z)) > TSR_QUANTIZATION_ERROR;
}

struct RrcPair {
  a: vec2<u32>,
  b: vec2<u32>,
};

fn rrcStep1(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> RrcPair {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var a = rrcUnpack3(rrcTileA[u32(y0 + x0)]); var b = rrcUnpack3(rrcTileB[u32(y0 + x0)]);
  var inLo = a; var inHi = a; var hiLo = b; var hiHi = b;
  a = rrcUnpack3(rrcTileA[u32(y0 + x1)]); b = rrcUnpack3(rrcTileB[u32(y0 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y0 + x2)]); b = rrcUnpack3(rrcTileB[u32(y0 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y1 + x0)]); b = rrcUnpack3(rrcTileB[u32(y1 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  let cA = rrcUnpack3(rrcTileA[u32(y1 + x1)]); let cB = rrcUnpack3(rrcTileB[u32(y1 + x1)]);
  inLo = min(inLo, cA); inHi = max(inHi, cA); hiLo = min(hiLo, cB); hiHi = max(hiHi, cB);
  a = rrcUnpack3(rrcTileA[u32(y1 + x2)]); b = rrcUnpack3(rrcTileB[u32(y1 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y2 + x0)]); b = rrcUnpack3(rrcTileB[u32(y2 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y2 + x1)]); b = rrcUnpack3(rrcTileB[u32(y2 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y2 + x2)]); b = rrcUnpack3(rrcTileB[u32(y2 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  return RrcPair(rrcPack3(tsrFastClamp(cB, inLo, inHi)), rrcPack3(tsrFastClamp(cA, hiLo, hiHi)));
}

@compute @workgroup_size(16, 16)
fn tsr_clamp(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  if (lane == 0u) {
    atomicStore(&rrcAnyNeed, 0u);
    rrcDoWork = 0u;
  }
  workgroupBarrier();

  let groupOrigin = vec2<i32>(group.xy * 16u);
  let checkOrigin = groupOrigin - vec2<i32>(6);
  var need = rrcHasEnergy(checkOrigin + rrcDivMod28(lane));
  need = need || rrcHasEnergy(checkOrigin + rrcDivMod28(lane + 256u));
  need = need || rrcHasEnergy(checkOrigin + rrcDivMod28(lane + 512u));
  if (lane < 16u) {
    need = need || rrcHasEnergy(checkOrigin + rrcDivMod28(lane + 768u));
  }
  if (need) { atomicOr(&rrcAnyNeed, 1u); }
  workgroupBarrier();
  if (lane == 0u) { rrcDoWork = atomicLoad(&rrcAnyNeed); }
  workgroupBarrier();
  if (workgroupUniformLoad(&rrcDoWork) == 0u) { return; }

  let tileOrigin = groupOrigin - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  let p0 = tileOrigin + rrcDivMod20(lane);
  rrcTileA[lane] = rrcPack3(tsrSmcs(tsrLoadIn(tsrInput, p0).rgb));
  rrcTileB[lane] = rrcPack3(tsrSmcs(tsrLoadIn(tsrHistory, p0).rgb));
  if (lane < 144u) {
    let n1 = lane + 256u;
    let p1 = tileOrigin + rrcDivMod20(n1);
    rrcTileA[n1] = rrcPack3(tsrSmcs(tsrLoadIn(tsrInput, p1).rgb));
    rrcTileB[n1] = rrcPack3(tsrSmcs(tsrLoadIn(tsrHistory, p1).rgb));
  }
  workgroupBarrier();

  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;
  let cIdx = u32(cy * 20 + cx);
  let ownA = rrcUnpack3(rrcTileA[cIdx]);
  let ownB = rrcUnpack3(rrcTileB[cIdx]);
  let r0 = rrcStep1(cx, cy, minL, maxL);
  var r1 = RrcPair(vec2<u32>(0u), vec2<u32>(0u));
  var rPos = vec2<i32>(0);
  if (lane < 68u) {
    rPos = rrcRing18(lane);
    r1 = rrcStep1(rPos.x, rPos.y, minL, maxL);
  }
  workgroupBarrier();
  rrcTileA[cIdx] = r0.a; rrcTileB[cIdx] = r0.b;
  if (lane < 68u) {
    let ri = u32(rPos.y * 20 + rPos.x);
    rrcTileA[ri] = r1.a; rrcTileB[ri] = r1.b;
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);

  var a = rrcUnpack3(rrcTileA[u32(y0 + x0)]); var b = rrcUnpack3(rrcTileB[u32(y0 + x0)]);
  var inLo = a; var inHi = a; var hiLo = b; var hiHi = b;
  a = rrcUnpack3(rrcTileA[u32(y0 + x1)]); b = rrcUnpack3(rrcTileB[u32(y0 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y0 + x2)]); b = rrcUnpack3(rrcTileB[u32(y0 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y1 + x0)]); b = rrcUnpack3(rrcTileB[u32(y1 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y1 + x1)]); b = rrcUnpack3(rrcTileB[u32(y1 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y1 + x2)]); b = rrcUnpack3(rrcTileB[u32(y1 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y2 + x0)]); b = rrcUnpack3(rrcTileB[u32(y2 + x0)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y2 + x1)]); b = rrcUnpack3(rrcTileB[u32(y2 + x1)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);
  a = rrcUnpack3(rrcTileA[u32(y2 + x2)]); b = rrcUnpack3(rrcTileB[u32(y2 + x2)]);
  inLo = min(inLo, a); inHi = max(inHi, a); hiLo = min(hiLo, b); hiHi = max(hiHi, b);

  let pixel = vec2<i32>(id.xy);
  textureStore(clampedInput, pixel, vec4<f32>(tsrFastClamp(ownA, inLo, inHi), 1.0));
  textureStore(clampedHistory, pixel, vec4<f32>(tsrFastClamp(ownB, hiLo, hiHi), 1.0));
}
`,ec=`@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrHistory: texture_2d<f32>;
@group(0) @binding(2) var tsrClampEnergy: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<uniform> params: TsrParams;

@fragment
fn tsr_clamp_fragment(@builtin(position) position: vec4<f32>) -> TsrClampResult {
  let p = vec2<i32>(position.xy);
  return tsrClamp(tsrInput, tsrHistory, p);
}
`,tc=`                                                                                                 
                                                                                                   
                                                                                                  
                                                                                              
                                                                                         
                                      
fn tsrResurrectGuide(pixel: vec2<i32>) -> vec4<f32> {
  let temporal = unpackSceneTemporalV1(textureLoad(dilated, pixel, 0));
  if (!temporal.validDepth) { return vec4<f32>(0.0, 0.0, 0.0, -1.0); }
  let uv = (vec2<f32>(pixel) + 0.5) / params.inputSize;
  let snapshot = tsrResurrectionScreen(uv, temporal.viewDepth, params.clipToResurrectionClip, params.projectionZ);
  let screen = snapshot.xy;
  if (snapshot.z <= 0.0 || any(abs(screen) > vec2<f32>(1.0))) { return vec4<f32>(0.0, 0.0, 0.0, -1.0); }
  let size = vec2<f32>(textureDimensions(resurrectionGuide));
  let low = 0.5 / size;
  let high = (params.inputSize - 0.5) / size;
  let sampleUv = clamp(tsrScreenToUv(screen) * params.inputSize / size, low, high);
  let guide = textureSampleLevel(resurrectionGuide, linearSampler, sampleUv, 0.0);
  return vec4<f32>(guide.rgb, max(guide.a, 0.0));
}
`,nc=`@group(0) @binding(0) var dilated: texture_2d<f32>;
@group(0) @binding(1) var resurrectionGuide: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var<uniform> params: TsrParams;
@group(0) @binding(4) var resurrectedOutput: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn tsr_resurrect_guide(@builtin(global_invocation_id) id: vec3<u32>) {
  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let p = vec2<i32>(id.xy);
  textureStore(resurrectedOutput, p, tsrResurrectGuide(p));
}
`,rc=`@group(0) @binding(0) var dilated: texture_2d<f32>;
@group(0) @binding(1) var resurrectionGuide: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var<uniform> params: TsrParams;

@fragment
fn tsr_resurrect_guide_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  return tsrResurrectGuide(vec2<i32>(position.xy));
}
`,ic=`                                                                                                   
                                                                                      
                                                                               
@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrClampedInput: texture_2d<f32>;
@group(0) @binding(2) var tsrClampedHistory: texture_2d<f32>;
@group(0) @binding(3) var tsrClampEnergy: texture_2d<f32>;
@group(0) @binding(4) var linearSampler: sampler;
@group(0) @binding(5) var<uniform> params: TsrParams;
@group(0) @binding(6) var rawEnergy: texture_storage_2d<rgba16float, write>;
@group(0) @binding(7) var rawDelta: texture_storage_2d<rgba16float, write>;

var<workgroup> rrmTileA: array<vec2<u32>, 400>;
var<workgroup> rrmTileB: array<vec2<u32>, 400>;
var<workgroup> rrmTileD: array<u32, 400>;
var<workgroup> rrmAnyNeed: atomic<u32>;
var<workgroup> rrmDoWork: u32;

fn rrmPack3(v: vec3<f32>) -> vec2<u32> {
  return vec2<u32>(pack2x16float(v.xy), pack2x16float(vec2<f32>(v.z, 0.0)));
}
fn rrmUnpack3(p: vec2<u32>) -> vec3<f32> {
  return vec3<f32>(unpack2x16float(p.x), unpack2x16float(p.y).x);
}
fn rrmPack111110(v: vec3<f32>) -> u32 {
  let c = clamp(v, vec3<f32>(0.0), vec3<f32>(1.0));
  return u32(round(c.x * 2047.0)) | (u32(round(c.y * 2047.0)) << 11u) | (u32(round(c.z * 1023.0)) << 22u);
}
fn rrmUnpack111110(p: u32) -> vec3<f32> {
  return vec3<f32>(
    f32(p & 2047u) * (1.0 / 2047.0),
    f32((p >> 11u) & 2047u) * (1.0 / 2047.0),
    f32(p >> 22u) * (1.0 / 1023.0),
  );
}
fn rrmDivMod20(n: u32) -> vec2<i32> {
  let y = (n * 3277u) >> 16u;
  return vec2<i32>(i32(n - y * 20u), i32(y));
}
fn rrmDivMod24(n: u32) -> vec2<i32> {
  let y = (n * 2731u) >> 16u;
  return vec2<i32>(i32(n - y * 24u), i32(y));
}
fn rrmRing18(lane: u32) -> vec2<i32> {
  if (lane < 18u) { return vec2<i32>(i32(lane) + 1, 1); }
  if (lane < 36u) { return vec2<i32>(i32(lane) - 17, 18); }
  if (lane < 52u) { return vec2<i32>(1, i32(lane) - 34); }
  return vec2<i32>(18, i32(lane) - 50);
}
fn rrmHasEnergy(pos: vec2<i32>) -> bool {
  let e = tsrLoadIn(tsrClampEnergy, pos).rgb;
  return max(e.x, max(e.y, e.z)) > TSR_QUANTIZATION_ERROR;
}

struct RrmStep1Core {
  blur: vec2<u32>,
  tv: vec2<u32>,
  filtHist: vec3<f32>,
  boxSize: vec3<f32>,
};
struct RrmPair {
  blur: vec2<u32>,
  tv: vec2<u32>,
};

fn rrmStep1Core(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> RrmStep1Core {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var j = u32(y0 + x0); var c = rrmUnpack3(rrmTileA[j]);
  var cLo = c; var cHi = c; var sumC = c; var cornerC = c;
  var cornerH = rrmUnpack3(rrmTileB[j]); var sumD = rrmUnpack111110(rrmTileD[j]);
  j = u32(y0 + x2); c = rrmUnpack3(rrmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += rrmUnpack3(rrmTileB[j]); sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y2 + x0); c = rrmUnpack3(rrmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += rrmUnpack3(rrmTileB[j]); sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y2 + x2); c = rrmUnpack3(rrmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; cornerC += c;
  cornerH += rrmUnpack3(rrmTileB[j]); sumD += rrmUnpack111110(rrmTileD[j]);

  j = u32(y0 + x1); c = rrmUnpack3(rrmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; var edgeC = c;
  var edgeH = rrmUnpack3(rrmTileB[j]); sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y1 + x0); c = rrmUnpack3(rrmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += rrmUnpack3(rrmTileB[j]); sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y1 + x2); c = rrmUnpack3(rrmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += rrmUnpack3(rrmTileB[j]); sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y2 + x1); c = rrmUnpack3(rrmTileA[j]);
  cLo = min(cLo, c); cHi = max(cHi, c); sumC += c; edgeC += c;
  edgeH += rrmUnpack3(rrmTileB[j]); sumD += rrmUnpack111110(rrmTileD[j]);

  j = u32(y1 + x1);
  let c11 = rrmUnpack3(rrmTileA[j]);
  let h11 = rrmUnpack3(rrmTileB[j]);
  let d11 = rrmUnpack111110(rrmTileD[j]);
  cLo = min(cLo, c11); cHi = max(cHi, c11); sumC += c11; sumD += d11;

  let blur = cornerC * 0.0625 + edgeC * 0.125 + c11 * 0.25;
  let filtHist = cornerH * 0.0625 + edgeH * 0.125 + h11 * 0.25;
  let tv = min(abs(1.125 * d11 - 0.125 * sumD), abs(1.125 * c11 - 0.125 * sumC));
  return RrmStep1Core(rrmPack3(blur), rrmPack3(tv), filtHist, cHi - cLo);
}

fn rrmStep1Border(lx: i32, ly: i32, minL: vec2<i32>, maxL: vec2<i32>) -> RrmPair {
  let y0 = clamp(ly - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(ly, minL.y, maxL.y) * 20;
  let y2 = clamp(ly + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(lx - 1, minL.x, maxL.x);
  let x1 = clamp(lx, minL.x, maxL.x);
  let x2 = clamp(lx + 1, minL.x, maxL.x);

  var j = u32(y0 + x0); var c = rrmUnpack3(rrmTileA[j]);
  var sumC = c; var cornerC = c; var sumD = rrmUnpack111110(rrmTileD[j]);
  j = u32(y0 + x2); c = rrmUnpack3(rrmTileA[j]); sumC += c; cornerC += c; sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y2 + x0); c = rrmUnpack3(rrmTileA[j]); sumC += c; cornerC += c; sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y2 + x2); c = rrmUnpack3(rrmTileA[j]); sumC += c; cornerC += c; sumD += rrmUnpack111110(rrmTileD[j]);

  j = u32(y0 + x1); c = rrmUnpack3(rrmTileA[j]); sumC += c; var edgeC = c; sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y1 + x0); c = rrmUnpack3(rrmTileA[j]); sumC += c; edgeC += c; sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y1 + x2); c = rrmUnpack3(rrmTileA[j]); sumC += c; edgeC += c; sumD += rrmUnpack111110(rrmTileD[j]);
  j = u32(y2 + x1); c = rrmUnpack3(rrmTileA[j]); sumC += c; edgeC += c; sumD += rrmUnpack111110(rrmTileD[j]);

  j = u32(y1 + x1);
  let c11 = rrmUnpack3(rrmTileA[j]); let d11 = rrmUnpack111110(rrmTileD[j]);
  sumC += c11; sumD += d11;
  let blur = cornerC * 0.0625 + edgeC * 0.125 + c11 * 0.25;
  let tv = min(abs(1.125 * d11 - 0.125 * sumD), abs(1.125 * c11 - 0.125 * sumC));
  return RrmPair(rrmPack3(blur), rrmPack3(tv));
}

@compute @workgroup_size(16, 16)
fn tsr_resurrect_measure(
  @builtin(global_invocation_id) id: vec3<u32>,
  @builtin(workgroup_id) group: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  if (lane == 0u) {
    atomicStore(&rrmAnyNeed, 0u);
    rrmDoWork = 0u;
  }
  workgroupBarrier();

  let groupOrigin = vec2<i32>(group.xy * 16u);
  let checkOrigin = groupOrigin - vec2<i32>(4);
  var need = rrmHasEnergy(checkOrigin + rrmDivMod24(lane));
  need = need || rrmHasEnergy(checkOrigin + rrmDivMod24(lane + 256u));
  if (lane < 64u) {
    need = need || rrmHasEnergy(checkOrigin + rrmDivMod24(lane + 512u));
  }
  if (need) { atomicOr(&rrmAnyNeed, 1u); }
  workgroupBarrier();
  if (lane == 0u) { rrmDoWork = atomicLoad(&rrmAnyNeed); }
  workgroupBarrier();
  if (workgroupUniformLoad(&rrmDoWork) == 0u) { return; }

  let tileOrigin = groupOrigin - vec2<i32>(2);
  let minL = max(vec2<i32>(0), -tileOrigin);
  let maxL = min(vec2<i32>(19), vec2<i32>(params.inputSize) - 1 - tileOrigin);

  let p0 = tileOrigin + rrmDivMod20(lane);
  let c0 = tsrLoadIn(tsrClampedInput, p0).rgb;
  let h0 = tsrLoadIn(tsrClampedHistory, p0).rgb;
  let own0 = tsrSmcs(tsrLoadIn(tsrInput, p0).rgb);
  rrmTileA[lane] = rrmPack3(c0);
  rrmTileB[lane] = rrmPack3(h0);
  rrmTileD[lane] = rrmPack111110(abs(own0 - c0));
  if (lane < 144u) {
    let n1 = lane + 256u;
    let p1 = tileOrigin + rrmDivMod20(n1);
    let c1 = tsrLoadIn(tsrClampedInput, p1).rgb;
    let h1 = tsrLoadIn(tsrClampedHistory, p1).rgb;
    let own1 = tsrSmcs(tsrLoadIn(tsrInput, p1).rgb);
    rrmTileA[n1] = rrmPack3(c1);
    rrmTileB[n1] = rrmPack3(h1);
    rrmTileD[n1] = rrmPack111110(abs(own1 - c1));
  }
  workgroupBarrier();

  let cx = i32(local.x) + 2;
  let cy = i32(local.y) + 2;
  let cIdx = u32(cy * 20 + cx);
  let core = rrmStep1Core(cx, cy, minL, maxL);
  var border = RrmPair(vec2<u32>(0u), vec2<u32>(0u));
  var bPos = vec2<i32>(0);
  if (lane < 68u) {
    bPos = rrmRing18(lane);
    border = rrmStep1Border(bPos.x, bPos.y, minL, maxL);
  }
  workgroupBarrier();
  rrmTileA[cIdx] = core.blur; rrmTileB[cIdx] = core.tv;
  if (lane < 68u) {
    let bi = u32(bPos.y * 20 + bPos.x);
    rrmTileA[bi] = border.blur; rrmTileB[bi] = border.tv;
  }
  workgroupBarrier();

  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let error = vec3<f32>(TSR_QUANTIZATION_ERROR);
  let y0 = clamp(cy - 1, minL.y, maxL.y) * 20;
  let y1 = clamp(cy, minL.y, maxL.y) * 20;
  let y2 = clamp(cy + 1, minL.y, maxL.y) * 20;
  let x0 = clamp(cx - 1, minL.x, maxL.x);
  let x1 = clamp(cx, minL.x, maxL.x);
  let x2 = clamp(cx + 1, minL.x, maxL.x);

  var j = u32(y0 + x0); var b = rrmUnpack3(rrmTileA[j]);
  var boxLow = b; var boxHigh = b; var cornerT = rrmUnpack3(rrmTileB[j]);
  j = u32(y0 + x2); b = rrmUnpack3(rrmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); cornerT += rrmUnpack3(rrmTileB[j]);
  j = u32(y2 + x0); b = rrmUnpack3(rrmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); cornerT += rrmUnpack3(rrmTileB[j]);
  j = u32(y2 + x2); b = rrmUnpack3(rrmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); cornerT += rrmUnpack3(rrmTileB[j]);

  j = u32(y0 + x1); b = rrmUnpack3(rrmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); var edgeT = rrmUnpack3(rrmTileB[j]);
  j = u32(y1 + x0); b = rrmUnpack3(rrmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); edgeT += rrmUnpack3(rrmTileB[j]);
  j = u32(y1 + x2); b = rrmUnpack3(rrmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); edgeT += rrmUnpack3(rrmTileB[j]);
  j = u32(y2 + x1); b = rrmUnpack3(rrmTileA[j]); boxLow = min(boxLow, b); boxHigh = max(boxHigh, b); edgeT += rrmUnpack3(rrmTileB[j]);

  j = u32(y1 + x1);
  let filteredInput = rrmUnpack3(rrmTileA[j]);
  boxLow = min(boxLow, filteredInput); boxHigh = max(boxHigh, filteredInput);
  let variation = cornerT * 0.0625 + edgeT * 0.125 + rrmUnpack3(rrmTileB[j]) * 0.25;

  let pixel = vec2<i32>(id.xy);
  let inputBoxSize = core.boxSize;
  var clampError = max(error, variation);
  clampError = max(clampError, inputBoxSize * (TSR_FILTERING_WEIGHT * 0.25));
  clampError = clampError + error;
  boxLow = boxLow - clampError;
  boxHigh = boxHigh + clampError;
  let filteredHistory = core.filtHist;
  let clampedFiltered = tsrFastClamp(filteredHistory, boxLow, boxHigh);
  let clampedEnergy = abs(clampedFiltered - filteredHistory);
  let boxSize = inputBoxSize * TSR_FILTERING_WEIGHT + error * (2.0 * TSR_FILTERING_WEIGHT);
  let delta = max(abs(filteredInput - filteredHistory), boxSize);
  let factor = saturate(vec3<f32>(1.0) - clampedEnergy / delta);
  textureStore(rawEnergy, pixel, vec4<f32>(clampedEnergy, tsrMin3(factor)));
  textureStore(rawDelta, pixel, vec4<f32>(delta, 1.0));
}
`,ac=`@group(0) @binding(0) var tsrInput: texture_2d<f32>;
@group(0) @binding(1) var tsrClampedInput: texture_2d<f32>;
@group(0) @binding(2) var tsrClampedHistory: texture_2d<f32>;
@group(0) @binding(3) var tsrClampEnergy: texture_2d<f32>;
@group(0) @binding(4) var linearSampler: sampler;
@group(0) @binding(5) var<uniform> params: TsrParams;

@fragment
fn tsr_resurrect_measure_fragment(@builtin(position) position: vec4<f32>) -> TsrMeasureResult {
  let p = vec2<i32>(position.xy);
  return tsrMeasure(tsrInput, tsrClampedInput, tsrClampedHistory, 0.0, p);
}
`,oc=`@group(0) @binding(0) var tsrScene: texture_2d<f32>;
@group(0) @binding(1) var tsrDecision: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var<uniform> params: TsrParams;
@group(0) @binding(4) var spatialOutput: texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size(8, 8)
fn tsr_spatial(@builtin(global_invocation_id) id: vec3<u32>) {
  if (any(id.xy >= vec2<u32>(params.inputSize))) { return; }
  let p = vec2<i32>(id.xy);
  textureStore(spatialOutput, p, tsrSpatial(p));
}
`,sc=`                                                                                                    
                                                                                             
                                                                                         
                                                                                   
                                                                                            
                                                                                         
const TSR_AA_MIN_LUMINANCE: f32 = 0.05;
const TSR_AA_ITERATIONS: i32 = 8;
const TSR_AA_MAX_10_BIT: f32 = 64512.0;

                                                                                         
fn tsrAaLuma(p: vec2<i32>) -> f32 {
  let c = min(textureLoad(tsrScene, clamp(p, vec2<i32>(0), vec2<i32>(params.inputSize) - 1), 0).rgb *
    tsrExposure(params.flicker.z), vec3<f32>(TSR_AA_MAX_10_BIT));
  let luma = dot(c, vec3<f32>(0.299, 0.587, 0.114));
  return luma / (0.5 + luma);
}
                                                                                 
fn tsrAaBilinear(p: vec2<i32>, side: vec2<i32>) -> f32 {
  return 0.5 * (tsrAaLuma(p) + tsrAaLuma(p + side));
}
                                                                                         
fn tsrAaQuantize(v: vec2<f32>) -> vec2<f32> {
  return (clamp(round(v * 14.0) + 8.0, vec2<f32>(1.0), vec2<f32>(15.0)) - 8.0) * (0.5 / 7.0);
}
                                                                                                    
                                                                                                                
                                                                      
fn tsrSpatial(pixel: vec2<i32>) -> vec4<f32> {
  if (!tsrDecisionSpatial(textureLoad(tsrDecision, pixel, 0).a)) { return vec4<f32>(0.0); }
  let c = tsrAaLuma(pixel);
  let n = tsrAaLuma(pixel + vec2<i32>(0, -1));
  let s = tsrAaLuma(pixel + vec2<i32>(0, 1));
  let e = tsrAaLuma(pixel + vec2<i32>(1, 0));
  let w = tsrAaLuma(pixel + vec2<i32>(-1, 0));
  let ne = tsrAaLuma(pixel + vec2<i32>(1, -1));
  let nw = tsrAaLuma(pixel + vec2<i32>(-1, -1));
  let se = tsrAaLuma(pixel + vec2<i32>(1, 1));
  let sw = tsrAaLuma(pixel + vec2<i32>(-1, 1));
                           
  let horizontalVariation = abs(0.5 * (ne + nw) - n) + abs(0.5 * (e + w) - c) + abs(0.5 * (se + sw) - s);
  let verticalVariation = abs(0.5 * (ne + se) - e) + abs(0.5 * (n + s) - c) + abs(0.5 * (nw + sw) - w);
  let diffN = abs(n - c);
  let diffS = abs(s - c);
  let diffE = abs(e - c);
  let diffW = abs(w - c);
  let browseVertically = horizontalVariation > verticalVariation;
  let noise = max(
    saturate(2.0 * abs(0.5 * (e + w) - c) - max(diffE, diffW)),
    saturate(2.0 * abs(0.5 * (n + s) - c) - max(diffN, diffS)));
  var direction = vec2<i32>(1, 0);
  var side = vec2<i32>(0, select(1, -1, diffN > diffS));
  var edgeLuma = select(s, n, diffN > diffS);
  if (browseVertically) {
    direction = vec2<i32>(0, 1);
    side = vec2<i32>(select(1, -1, diffW > diffE), 0);
    edgeLuma = select(e, w, diffW > diffE);
  }
  let lumaDelta = abs(edgeLuma - c) * 0.5;
  if (lumaDelta <= TSR_AA_MIN_LUMINANCE) { return vec4<f32>(0.0, 0.0, noise, 0.0); }
  let browseDelta = saturate(lumaDelta / TSR_AA_MIN_LUMINANCE);
                                                                                               
                                                                           
  let merged = 0.5 * (edgeLuma + c);
  let minLuma = merged - 0.25 * abs(edgeLuma - c);
  let maxLuma = merged + 0.25 * abs(edgeLuma - c);
  let edgeMoreLuminous = edgeLuma > c;
  var stopMinP = false;
  var stopMaxP = false;
  var stopMinN = false;
  var stopMaxN = false;
  var lengthP = TSR_AA_ITERATIONS;
  var lengthN = TSR_AA_ITERATIONS;
  for (var i = 1; i <= TSR_AA_ITERATIONS; i++) {
    let sampleP = tsrAaBilinear(pixel + direction * i, side);
    let sampleN = tsrAaBilinear(pixel - direction * i, side);
    let byMinP = sampleP < minLuma && !stopMaxP;
    let byMaxP = sampleP > maxLuma && !stopMinP;
    let byMinN = sampleN < minLuma && !stopMaxN;
    let byMaxN = sampleN > maxLuma && !stopMinN;
    stopMinP = stopMinP || byMinP;
    stopMaxP = stopMaxP || byMaxP;
    stopMinN = stopMinN || byMinN;
    stopMaxN = stopMaxN || byMaxN;
    lengthP -= select(0, 1, stopMinP || stopMaxP);
    lengthN -= select(0, 1, stopMinN || stopMaxN);
  }
  let incrementP = select(stopMinP, stopMaxP, edgeMoreLuminous);
  let incrementN = select(stopMinN, stopMaxN, edgeMoreLuminous);
  let decrementP = select(stopMaxP, stopMinP, edgeMoreLuminous);
  let decrementN = select(stopMaxN, stopMinN, edgeMoreLuminous);
                           
  let inverseLength = 1.0 / (1.0 + f32(lengthN) + f32(lengthP));
  var distance = 0.0;
  if (!incrementN && !incrementP && !decrementP && !decrementN) {
    distance = 0.0;
  } else if (incrementN && incrementP) {
    distance = 0.5;
  } else if (decrementN && decrementP) {
    distance = 0.0;
  } else if (incrementN) {
    distance = 0.5 - (f32(lengthN) + 0.5) * inverseLength;
  } else if (incrementP) {
    distance = 0.5 - (f32(lengthP) + 0.5) * inverseLength;
  }
  let offset = tsrAaEncode(tsrAaQuantize(vec2<f32>(side) * (browseDelta * distance)));
  return vec4<f32>(offset, round(noise * 255.0) / 255.0, 0.0);
}
`,cc=`@group(0) @binding(0) var tsrScene: texture_2d<f32>;
@group(0) @binding(1) var tsrDecision: texture_2d<f32>;
@group(0) @binding(2) var linearSampler: sampler;
@group(0) @binding(3) var<uniform> params: TsrParams;

@fragment
fn tsr_spatial_fragment(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  return tsrSpatial(vec2<i32>(position.xy));
}
`,Z=rs.replace(/^#define_import_path.*$/gm,``),lc=`
fn loadSceneTemporal(pixel : vec2<i32>) -> vec4<f32> { return textureLoad(sceneTemporal, pixel, 0); }
fn tsrClosestSceneTemporalAt(center : vec2<i32>, radius : i32) -> TsrGeometry {
  return tsrClosestTemporalAt(sceneTemporal, center, radius);
}
`,uc=`
@group(0) @binding(17) var velocityDepth : texture_depth_2d;
@group(0) @binding(18) var<uniform> velocityView : View;
fn loadSceneTemporal(pixel : vec2<i32>) -> vec4<f32> {
  return sceneTemporalFromVelocity(pixel, velocityDepth, sceneTemporal, velocityView);
}
fn tsrClosestSceneTemporalAt(center : vec2<i32>, radius : i32) -> TsrGeometry {
  let closest = closestSceneVelocity(center, radius, velocityDepth, sceneTemporal, velocityView);
  return TsrGeometry(closest.packed, closest.depthEdge);
}
`,dc=`
fn tsrClosestSceneTemporal(uv : vec2<f32>, radius : i32) -> TsrGeometry {
  return tsrClosestSceneTemporalAt(tsrPixel(uv, textureDimensions(sceneTemporal)), radius);
}
`;function fc(e,t,n){return[n?cs:Z,Y,n?e.replace(`var sceneTemporal: texture_2d<f32>;`,`var sceneTemporal: texture_2d<u32>;`):e,n?uc:lc,dc,t].join(`
`)}var pc=e=>[Z,Y,e,bs].join(`
`),mc=`
fn tsrPublishHalf(pixel: vec2<u32>, lane: u32, size: vec2<u32>, color: vec4<f32>) {}
`,hc=`
@group(0) @binding(17) var halfColorOutput: texture_storage_2d<rgba16float, write>;
// Quantize each lane to match a separate read of the resolved FP16 color.
// Clamped lanes compute the border pixel to fill the last 2x2 footprint.
var<workgroup> tileColor: array<vec2<u32>, 64>;
fn tsrPublishHalf(pixel: vec2<u32>, lane: u32, size: vec2<u32>, color: vec4<f32>) {
  tileColor[lane] = vec2<u32>(pack2x16float(color.xy), pack2x16float(color.zw));
  workgroupBarrier();
  if (all(pixel < size) && all(pixel % 2u == vec2<u32>(0u))) {
    let a = tileColor[lane];
    let b = tileColor[lane + 1u];
    let c = tileColor[lane + 8u];
    let d = tileColor[lane + 9u];
    let xy = (unpack2x16float(a.x) + unpack2x16float(b.x) + unpack2x16float(c.x) + unpack2x16float(d.x)) * 0.25;
    let zw = (unpack2x16float(a.y) + unpack2x16float(b.y) + unpack2x16float(c.y) + unpack2x16float(d.y)) * 0.25;
    textureStore(halfColorOutput, vec2<i32>(pixel / 2u), vec4<f32>(xy, zw));
  }
}
`,gc=Us.replace(`// TSR_RECONSTRUCTION_EDGE_GUARD`,`if (!inside) { return; }`),_c=pc(ys),vc=fc(ws,Ts,!1),yc=fc(ws,Ts,!0),bc=fc(X+Es,Ts,!1),xc=fc(X+Es,Ts,!0),Sc=e=>[Z,Y,e,Ws].join(`
`),Cc=Sc(mc+gc),wc=Sc(hc+Us),Tc=`${Z}
${Y}
${Vs}`,Ec=pc(X+xs),Dc=Sc(X+Gs),Q=e=>[Z,Y,e,qs].join(`
`),Oc=Q(Ss),kc=Q(ks),Ac=Q(Ks),jc=Q(Ys),Mc=Q(X+Cs),Nc=Q(X+As),Pc=Q(X+Js),Fc=Q($s),Ic=Q(X+ec),Lc=Q(ic),Rc=Q(X+ac),zc=e=>[Z,Y,e,tc].join(`
`),Bc=zc(nc),Vc=zc(X+rc),Hc=e=>[Z,Y,e,sc].join(`
`),Uc=Hc(oc),Wc=Hc(X+cc),Gc=e=>[Z,Y,e,Zs].join(`
`),Kc=Gc(Xs),qc=Gc(X+Qs),Jc=e=>[Z,Y,e].join(`
`),Yc=Jc(Ds),Xc=Jc(X+Os),$=e=>[Z,Y,e,qs,Ps].join(`
`),Zc=$(js),Qc=$(Ms),$c=$(Ls),el=$(zs),tl=$(Fs),nl=$(X+Ns),rl=$(X+Rs),il=$(X+Bs),al=$(X+Is),ol=`${Z}
${Y}
${X}
${Hs}`,sl=Cc,cl=wc,ll=Dc,ul={standard:`forgeax_material::standard`,unlit:`forgeax_material::unlit`,sprite:`forgeax_material::sprite`},dl=`forgeax_material::default_standard_surface`,fl=[`forgeax::default-standard-pbr`,`forgeax::standard-terrain`,`forgeax::standard-terrain-ids`,`forgeax::standard-terrain-detail`,`forgeax::standard-terrain-detail-shadow`,`forgeax::standard-terrain-shadow`,`forgeax::standard-terrain-ids-shadow`,`forgeax::single-layer-medium`,`forgeax::pbr-skin`,`forgeax::default-standard-pbr-skin`,`forgeax::default-unlit`,`forgeax::default-shadow-caster`,`forgeax::sprite`,`forgeax::sprite-lit`,`forgeax::msdf-text`,ul.standard,ul.unlit,ul.sprite,`forgeax_material::sprite-lit`];function pl(e){return fl.includes(e)}function ml(e){let t=e.passes??[];return t.length>0&&e.surface===void 0&&(e.staticSwitches===void 0||Object.keys(e.staticSwitches).length===0)&&!e.parameters?.some(e=>e.name===`clippingControl`)&&t.every(e=>pl(e.program.module)&&(e.program.moduleSlots?.surface===void 0||e.program.moduleSlots.surface===`forgeax_material::default_standard_surface`))}var hl={standard:[{name:`baseColor`,type:`color`},{name:`metallic`,type:`f32`},{name:`roughness`,type:`f32`},{name:`alphaCutoff`,type:`f32`,optional:!0}],unlit:d(`srgb`),sprite:[{name:`colorTint`,type:`vec4`,colorSpace:`srgb`}]},gl={standard:{baseColor:[1,1,1,1],metallic:0,roughness:.5,alphaCutoff:0},unlit:{baseColor:[1,1,1,1]},sprite:{colorTint:[1,1,1,1]}};function _l(e){return{kind:`material`,passes:[{name:`forward`,program:{module:ul[e],...e===`standard`?{moduleSlots:{surface:dl}}:{}},renderState:{tags:{LightMode:`Forward`}}}],parameters:e===`standard`?i(hl[e]):hl[e],values:gl[e]}}var vl=1e-5;export{Ot as $,Ze as $n,jn as $r,_s as $t,qn as A,jc as An,Pi as Ar,Un as At,C as B,Wc as Bn,j as Br,sn as Bt,er as C,ll as Cn,xa as Cr,Pn as Ct,tr as D,sl as Dn,na as Dr,Jn as Dt,nr as E,wc as En,Xr as Er,Zt as Et,at as F,Fc as Fn,Ri as Fr,Sn as Ft,vt as G,Oi as Gn,Dn as Gr,to as Gt,w as H,fi as Hn,aa as Hr,$t as Ht,ot as I,Vc as In,ur as Ir,vn as It,Ct as J,Xt as Jn,Vn as Jr,ms as Jt,_t as K,ua as Kn,O as Kr,ls as Kt,st as L,Bc as Ln,yt as Lr,nn as Lt,jr as M,qc as Mn,J as Mr,fn as Mt,cs as N,Kc as Nn,Xo as Nr,gn as Nt,us as O,Cc as On,ia as Or,Yn as Ot,os as P,Ic as Pn,Qe as Pr,rn as Pt,kt as Q,Se as Qn,An as Qr,vs as Qt,ct as R,Rc as Rn,z as Rr,on as Rt,No as S,Tc as Sn,Be as Sr,fs as St,or as T,cl as Tn,ra as Tr,yn as Tt,gt as U,$o as Un,Bn as Ur,Mn as Ut,ht as V,Uc as Vn,ke as Vr,cn as Vt,Ft as W,es as Wn,En as Wr,k as Wt,S as X,Yt as Xn,On as Xr,gs as Xt,pt as Y,ri as Yn,Hn as Yr,hs as Yt,dt as Z,Kr as Zn,Tn as Zr,vl as Zt,fl as _,$c as _n,ka as _r,_n as _t,_e as a,bc as an,ml as ar,Pt as at,Ut as b,Zc as bn,Re as br,tn as bt,ge as c,Xc as cn,U as cr,Yi as ct,Qt as d,kc as dn,A as dr,Lo as dt,kn as ei,Ec as en,zr as er,wt as et,dl as f,nl as fn,Le as fr,zo as ft,be as g,rl as gn,Aa as gr,$a as gt,Qa as h,tl as hn,Br as hr,ds as ht,ul as i,_i as ii,xc as in,cr as ir,Lt as it,Ko as j,Ac as jn,Yo as jr,dn as jt,Ar as k,Pc as kn,di as kr,ln as kt,Qn as l,Yc as ln,hi as lr,Ji as lt,qo as m,al as mn,Vr as mr,Ho as mt,Ao as n,qi as ni,Mc as nn,Ca as nr,zt as nt,ve as o,yc as on,pl as or,It as ot,Xn as p,Qc as pn,kr as pr,Po as pt,St as q,_l as qn,bn as qr,ps as qt,Go as r,mi as ri,Oc as rn,sr as rr,Rt as rt,ye as s,vc as sn,Na as sr,De as st,jo as t,zn as ti,_c as tn,wa as tr,Et as tt,Zn as u,Nc as un,vi as ur,Ro as ut,Jo as v,il as vn,$n as vr,un as vt,ar as w,Dc as wn,Yr as wr,xn as wt,Mo as x,ol as xn,ze as xr,en as xt,Za as y,el as yn,Sa as yr,Nn as yt,lt as z,Lc as zn,B as zr,an as zt};