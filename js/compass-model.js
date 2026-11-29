"use strict";

function createCompassModel(THREE) {
  const PI = Math.PI, L = 10, Q = 3;
  /* ---------- コンパス3Dモデル ---------- */
  const Mt=(c,sh,sp,fl)=>new THREE.MeshPhongMaterial({color:c,shininess:sh,specular:sp,flatShading:!!fl});
  const mBlue=Mt(0x4a86d8,60,0x8899bb),mNavy=Mt(0x0b3a8c,50,0x556688),mHd=Mt(0x0b3a8c,40,0x445577,1),mRib=Mt(0x4f86dc,40,0x445577),
   mSil=Mt(0xd4d8de,90,0xffffff),mBlk=Mt(0x1c2229,40,0x667788,1),mGrn=Mt(0x20a52e,40,0x335533,1),mWd=Mt(0xf0cf94,10,0x111111,1),mLd=Mt(0x15151a,30,0x444444),mNd=Mt(0xc9ced6,100,0xffffff);
  const add=(p,geo,mat,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m;};
  const cp=new THREE.Group(); // ローカル原点=針と鉛筆の中点, +x=針側, +y=ヒンジ方向, +z=表面
  function armGeo(len,w0,w1,dp){const sh=new THREE.Shape();sh.moveTo(-w0,0);sh.lineTo(w0,0);sh.lineTo(w1,-len);sh.lineTo(-w1,-len); // 直線の先細アーム
   const ge=new THREE.ExtrudeGeometry(sh,{depth:dp,bevelEnabled:true,bevelThickness:.03,bevelSize:.03,bevelSegments:1});ge.translate(0,0,-dp/2);return ge;}
  // ヒンジヘッド+つまみ
  const head=new THREE.Group();cp.add(head);
  {const sh=new THREE.Shape();[[-.8,.6],[.8,.6],[1,-1.3],[.35,-1.3],[0,-.55],[-.35,-1.3],[-1,-1.3]].forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));
   const ge=new THREE.ExtrudeGeometry(sh,{depth:.9,bevelEnabled:true,bevelThickness:.08,bevelSize:.08,bevelSegments:2});ge.translate(0,0,-.45);add(head,ge,mNavy);}
  [1,-1].forEach(s=>{add(head,new THREE.CylinderGeometry(.27,.27,.1,20),mSil,0,-.2,s*.57).rotation.x=PI/2;});
  add(head,new THREE.CylinderGeometry(.4,.44,2.6,16),mHd,0,1.9,0);
  for(let i=0;i<8;i++){const a=i*PI/4;add(head,new THREE.BoxGeometry(.09,2.5,.15),mRib,Math.cos(a)*.45,1.9,Math.sin(a)*.45).rotation.y=-a;}
  // 針側の脚(+x) : アーム・針・16枚歯ギヤ
  const legN=new THREE.Group(),legP=new THREE.Group();cp.add(legN,legP);
  // 鉛筆脚: 鉛筆は腕に対し固定角DLで取り付け。腕長APは「ヒンジ→鉛筆先=L」から決まり、腕はH→P線よりEPSだけ外へ開く
  const DL=10*PI/180,AP=-Q*Math.cos(DL)+Math.sqrt(L*L-Q*Q*Math.sin(DL)**2),EPS=Math.atan2(Q*Math.sin(DL),AP+Q*Math.cos(DL));
  add(legN,armGeo(8.7,.36,.2,.4),mBlue);add(legP,armGeo(AP,.36,.26,.34),mBlue);
  add(legN,new THREE.CylinderGeometry(.15,0,1.3,12),mNd,0,-9.35,0); // 針は腕と同軸(腕の先端から続く)
  {const gy=-4.6,gx=0,sh=new THREE.Shape();
   for(let i=0;i<32;i++){const a=i*PI/16,r=i%2?.55:.66,x=Math.cos(a)*r,y=Math.sin(a)*r;i?sh.lineTo(x,y):sh.moveTo(x,y);}
   const ge=new THREE.ExtrudeGeometry(sh,{depth:.08,bevelEnabled:false});ge.translate(0,0,-.04);
   add(legN,ge,mSil,gx,gy,-.3);add(legN,new THREE.CylinderGeometry(.14,.14,.8,12),mSil,gx,gy,-.07).rotation.x=PI/2;}
  // 鉛筆側の脚(-x) : ホルダー・ツマミネジ・六角鉛筆(先端がP)
  const pcl=new THREE.Group();pcl.position.set(Q*Math.sin(DL),-AP-Q*Math.cos(DL),0);pcl.rotation.z=DL;legP.add(pcl); // 原点=鉛筆の先(P)
  const hold=new THREE.Group();hold.position.y=Q;pcl.add(hold);
  add(hold,new THREE.BoxGeometry(1.25,1.5,1.1),mBlue);
  add(hold,new THREE.CylinderGeometry(.5,.5,.55,18),mBlk,-.95,0,0).rotation.z=PI/2;
  add(hold,new THREE.CylinderGeometry(.15,.15,.6,10),mSil,-.55,0,0).rotation.z=PI/2;
  add(pcl,new THREE.CylinderGeometry(.12,0,.5,6),mLd,0,.25,0);
  add(pcl,new THREE.CylinderGeometry(.34,.12,1,6),mWd,0,1,0);
  add(pcl,new THREE.CylinderGeometry(.34,.34,5.5,6),mGrn,0,4.25,0);
  cp.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});

  // 逆運動学: 針N・鉛筆先Pを必ず用紙面(y=0)に置き、ヒンジは二等分面上で傾ける
  const ex=new THREE.Vector3(),ey=new THREE.Vector3(),ez=new THREE.Vector3(),mt=new THREE.Matrix4();
  function pose(x,z,r,ph,bd,lift){
   const th=Math.asin(r/(2*L)),h=Math.sqrt(L*L-r*r/4),b=bd*PI/180,c=Math.cos(ph),s=Math.sin(ph);
   ex.set(-c,0,-s);                                   // 鉛筆→針
   ey.set(-Math.sin(b)*s,Math.cos(b),Math.sin(b)*c);  // 鉛筆の進行方向(接線)へ傾けたヒンジ軸
   ez.crossVectors(ex,ey);mt.makeBasis(ex,ey,ez);cp.quaternion.setFromRotationMatrix(mt);
   cp.position.set(x+r/2*c,lift,z+r/2*s);
   head.position.set(0,h,0);legN.position.set(0,h,0);legP.position.set(0,h,0);
   legN.rotation.z=th;
   legP.rotation.z=-th-EPS; // 両脚とも先端までの距離はL(逆運動学)
   return{th,h};}

  return { group: cp, pose, legLength: L };
}
