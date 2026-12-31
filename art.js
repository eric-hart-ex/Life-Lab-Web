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
function draw(k){
 const src={bike:'assets/bike.png',car:'assets/car.png',home:'assets/home.jpg'}[k];
 return '<img class="scene" src="'+src+'" alt="" decoding="async" width="920" height="260">';
}