'use strict';
const icons={
  all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  bike:'M8.5 16a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0 M22.3 16a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0 M5 16h7l4.3-7H10l-5 7 M12 16l-4-7H5 M19 16l-4-11h-3',
  car:'M3 12l2-6q.5-1 2-1h10q1.5 0 2 1l2 6v6H3z M3 11h18M5 18v2 M19 18v2 M6 14.5h2 M16 14.5h2 M2 9h2 M20 9h2',
  home:'M2 11L12 3l10 8 M5 9v12h5v-7h4v7h5V9',
  more:'M5 12h.2M12 12h.2M19 12h.2',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  add:'M12 4v16 M4 12h16',close:'M6 6l12 12 M18 6L6 18',
  check:'M4 12l5 5L20 6',
  date:'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h1 M12 14h1 M16 14h1 M8 17h1 M12 17h1',
  settings:'M2 6h5 M11 6h11 M2 12h11 M17 12h5 M2 18h3 M9 18h13 M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M9 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  edit:'M4 16L16 4l4 4L8 20l-5 1z M13 7l4 4 M12 21h9',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  care:'M21 5l-4 4-3-3 4-4a6 6 0 0 0-7 7L3 17a2.8 2.8 0 0 0 4 4l8-8a6 6 0 0 0 6-8',
  protect:'M12 2C9 4 6 5 3.5 5.5V11q0 7 8.5 11 8.5-4 8.5-11V5.5C17 5 14 4 12 2Z M8 11l3 3 5-5',
  note:'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6 M9 12h4',
  file:'M5 2h9l5 5v15H5z M14 2v6h5 M8 12h8 M8 16h5',
  gauge:'M3 18a10 10 0 1 1 18 0H3z M12 14l4-5 M12 14h.1',
  bell:'M5 14V9a7 7 0 0 1 14 0v5l2 4H3z M10 21h4',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 11v5 M12 7.5h.1'
};
function icon(k,size=18){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?4:1.8)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[k]+'"/></svg>'}
function draw(k) {
 const isBike=k==='bike', isCar=k==='car', sky=isBike?'#ffd397':isCar?'#b7caed':'#a7d7c9';
 const wheel=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r/18+')"><circle r="18" fill="#1a2a3c"/><circle r="12.3" fill="#a4b4c0"/><circle r="10.5" fill="#344653"/>'+Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+')" d="M-2 0l1-11h3L1 0Z" fill="#e5ebef"/>').join('')+'<circle r="3.4" fill="#203441" stroke="#e0e7ee"/></g>';
 const town='<circle cx="242" cy="43" r="34" fill="'+sky+'"/><g fill="'+sky+'" opacity=".55"><path d="M0 106V88l43-26 31 13 35-21 46 25 45-17 25 5 34-12 21 4 40-15v62z"/><path d="M0 105V78L18 72V52h20v29L94 87l65-33 31 22h78V38h15v39h5V60h19v29h13v16z"/></g><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M42 33h42m-7-6h21m163-2h36m-21 6h16"/></g><ellipse cx="161" cy="105" rx="120" ry="5" fill="#202d3c" opacity=".13"/>';
 const bike=wheel(105,86,19)+wheel(218,86,19)+
 '<path d="M88 86l33-28 23 28H95m93-50 30 50" stroke="#273848" stroke-width="6" fill="none"/><path d="M85 50l-9-7 10 23-6 11 5 2 8-16 21-3z" fill="#182739"/><path d="M91 42l-12-8h12l12 11h39l10 13-13 6-30-2z" fill="#2a3641"/><path d="M83 42q29 8 52 7l16 5 11 19h17l13-23-18-36 14-2 12 11 17 34-14 11-16 22h-43l-15-23-37-10z" fill="#fa672e" stroke="#352d33" stroke-width="1.8"/><path d="M85 45l53 8-14 11-30-8zm110-18 19 29-24 18 12-24z" fill="#ff9943"/><path d="M88 41l-6-9 31 5 12 5 30 1q12 1 9 7l-12 7-21-6-29-3zM119 69l20-10 23 18h20l11-9 11-1-18 24h-49z" fill="#182737"/><path d="M153 75l-12-21 22-4-1 19 22 2-4 4z" fill="#415467"/><path d="M91 48l13 3-9 5-6-2z" fill="#fff0bb"/><path d="M194 29l2-22 8 5 9 25z" fill="#486173" opacity=".86"/><path d="M207 38l8 17-7 2-7-14z" fill="#fffede"/><path d="M185 30l-9-17-9 1m26 12-17 1" stroke="#243341" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M162 9l12 1 3 5-12 2z" fill="#1a3043"/><path d="M195 79q11-28 40-7l-15-2z" fill="#f76d30" stroke="#202e3a" stroke-width="1.6"/><path d="M95 80l35 3 14 11H98l-12-10z" fill="#263b4a"/><path d="M94 82l31 4 7 4-35-1z" fill="#c9d5df"/><path d="M107 54l22 1-10 4z" fill="#ebecee"/>';
 const car='<path d="M45 64l8-7 42-9 39-21q17-5 65 0l32 22 38 7 10 9 3 19-7 6H44l-5-9z" fill="#647fa9" stroke="#20344d" stroke-width="2"/><path d="M43 69l8-12 47-8 65-8 70 9 32 6 12 7-50 2-96 1z" fill="#9fb7d6"/><path d="M95 51l38-22q16-6 65-1l34 22z" fill="#22384f" stroke="#d3e1eb" stroke-width="2"/><path d="M107 48l32-17 18-2v18zm58-19 25 2 20 16h-42zm32 4 22 13h-5z" fill="#456680"/><path d="M136 32l-29 16h27l14-19zM173 30l14 17h18l-20-17z" fill="#7295af"/><path d="M39 76l28-2 35 7 107-1 57-11 16 9-3 11H44z" fill="#394f71"/><path d="M114 84l98-3-6 4-88 2z" fill="#cfdfed"/><path d="M48 62l28 1-16 8-15-1z" fill="#ff5d43"/><path d="M279 63l-31-4 15 11 16-3z" fill="#f6f9ff"/><path d="M264 76h17l-2 7-11-2z" fill="#1a2f4a"/><path d="M106 54l6 27m48-32 1 32m60-27-2 14" stroke="#4d688b" stroke-width="1.2" fill="none"/><path d="M117 58h10m45-1h10" stroke="#243c59" stroke-width="2.8" stroke-linecap="round"/><path d="M203 52q-1-12 13-9l5 7z" fill="#20344d"/>'+wheel(90,85,20)+wheel(231,85,20);
 const windows=(x,y,n,m)=>Array.from({length:n*m},(_,i)=>'<path d="M'+(x+14*(i%n))+' '+(y+15*Math.floor(i/n))+'h7v10h-7z" fill="'+(i%5===1?'#f7bc67':'#345664')+'"/>').join('');
 const house='<path fill="#508678" d="M64 99V57l39-24h71v66z"/><path d="M97 102V39h65v63z" fill="#fdf9ea"/><path d="M156 102V22h59v80z" fill="#e5f0e8"/><path d="M215 22l27 12v68h-27zM75 52l22-13v63H75z" fill="#7fa89d"/><path d="M94 37h60v-5H94zM152 19h66v5h-66z" fill="#244451"/>'+windows(104,46,3,3)+windows(168,29,3,4)+'<path d="M0 102h320v4H0z" fill="#81af9a"/><path d="M152 44h64m-64 15h64m-64 15h64M95 61h60M95 76h60" stroke="#6f978f" stroke-width="2.5"/><path d="M153 102V78h72v24" fill="#27434d"/><path d="M163 102V85h51v17" fill="#86acaa"/><path d="M142 80h90" stroke="#153645" stroke-width="5"/><g fill="#317769"><path d="M32 101q4-17 20-13 6-17 19-4 16-4 22 17zm181 0q14-23 32-12 10-20 27-5 10-1 17 17z"/><ellipse cx="70" cy="69" rx="13" ry="24"/><ellipse cx="255" cy="67" rx="16" ry="27"/></g><path d="M70 65v38m185-42v42" stroke="#1c3a37" stroke-width="3"/>';
 return '<svg class="scene" viewBox="0 0 320 115" aria-hidden="true" preserveAspectRatio="xMidYMax meet">'+town+(isBike?bike:isCar?car:house)+'</svg>';
}

