// Petal-nozzle buttercream. Nested, overlapping ribbons with a curled lip.
export function pipeRose(xyz,rgb,index,emit,seed=0){
  const tau=Math.PI*2;
  for(const [row,count] of [3,5,6].entries()){
    const cols=12, rows=8;
    for(let i=0;i<count;i++){
      const base=xyz.length/3;
      const center=tau*i/count+row*1.51+seed*.73;
      const wobble=Math.sin(seed*7+i*23+row*5);
      for(let v=0;v<=rows;v++)for(let j=0;j<=cols;j++){
        const u=j/cols,t=v/rows,arch=Math.sin(Math.PI*u);
        const a=center+(u-.5)*tau/count*1.64+.48*t;
        const lip=(.152-row*.035+.006*wobble)*(.63+.37*arch**.85);
        const h=-.008+(lip+.008)*t;
        const r=(.003+row*.022)* (1-t)+t*(.009+row*.046+.020*arch+.025*(u-.5))
          +.013*Math.sin(Math.PI*t)+.009*t**5*(1+.35*Math.cos(4*a));
        emit(Math.cos(a)*r,Math.sin(a)*r,h);
        const shade=.84+.19*t+.055*arch+.021*wobble+.07*t**5;
        rgb.push(shade,shade*.993,shade*.974);
        if(v&&j){
          const b=base+v*(cols+1)+j;
          index.push(b-cols-2,b-cols-1,b,b-cols-2,b,b-1);
        }
      }
    }
  }
}
