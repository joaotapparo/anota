(() => {
  'use strict';
  const $ = s => document.querySelector(s);

  const MAPAS = {
    tarefas: ['..........', '##..#####.', '..........', '##..#####.', '..........', '##..####..', '..........'],
    habitos: ['..#####...', '.##...##..', '##.....##.', '#.......#.', '.........', '#.......#.', '.##...##..'],
    agua: ['....##....', '....##....', '...####...', '..######..', '.#######..', '.#######..', '..#####...'],
    dinheiro: ['..######..', '.##....##.', '##..##..##', '#...##...#', '#...##...#', '##..##..##', '.##....##.'],
    semana: ['.########.', '.#......#.', '##.####.##', '#........#', '#.#.#.#..#', '#........#', '.########.'],
    inbox: ['..........', '#........#', '#..####..#', '#........#', '##########', '#........#', '##########'],
    relogio: ['..######..', '.#......#.', '#........#', '#...##...#', '#...#.#..#', '#........#', '.#......#.'],
  };
  const pixel = linhas => `<g fill="currentColor">${linhas.flatMap((l, y) => [...l].map((c, x) => c === '#' ? `<rect x="${x}" y="${y}" width="1.05" height="1.05"/>` : '')).join('')}</g>`;

  const DIGITOS = {
    0: ['#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'], 1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    2: ['#####', '....#', '....#', '#####', '#....', '#....', '#####'], 3: ['#####', '....#', '....#', '.###.', '....#', '....#', '#####'],
    4: ['#...#', '#...#', '#...#', '#####', '....#', '....#', '....#'], 5: ['#####', '#....', '#....', '#####', '....#', '....#', '#####'],
    6: ['#####', '#....', '#....', '#####', '#...#', '#...#', '#####'], 7: ['#####', '....#', '....#', '...#.', '..#..', '..#..', '..#..'],
    8: ['#####', '#...#', '#...#', '#####', '#...#', '#...#', '#####'], 9: ['#####', '#...#', '#...#', '#####', '....#', '....#', '#####'],
  };

  const celulas = [...document.querySelectorAll('#pixAgua i')];
  let cheios = -1;
  const canvas = $('#matriz');
  const ctx = canvas.getContext('2d');

  function desenhar(hhmm) {
    ultimo = hhmm;
    if (!canvas) return;
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const [H, M] = [hhmm.slice(0, 2), hhmm.slice(3, 5)];
    const grade = H[0] === '0' ? [H[1], -9, -8, M[0], M[1]] : [H[0], H[1], -8, M[0], M[1]];
    const cols = grade.length * 6 - 1, cel = Math.min(w / cols, h / 7), ox = (w - cols * cel) / 2, oy = (h - 7 * cel) / 2;
    const aceso = getComputedStyle(document.querySelector('.t-relogio')).getPropertyValue('--cor').trim();
    for (let c = 0; c < cols; c++) for (let r = 0; r < 7; r++) {
      const x = ox + (c + .5) * cel, y = oy + (r + .5) * cel;
      let on = false;
      const d = Math.floor(c / 6), k = c % 6;
      if (grade[d] === -8) on = r === 2 || r === 4;
      else if (k < 5 && grade[d] >= 0) on = DIGITOS[grade[d]][r][k] === '#';
      ctx.beginPath();
      ctx.fillStyle = on ? aceso : 'rgba(255,255,255,.16)';
      ctx.arc(x, y, on ? cel * .4 : cel * .13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  window.AnotaBento = {
    icones: Object.fromEntries(Object.entries(MAPAS).map(([k, v]) => [k, pixel(v)])),
    aoTique: desenhar,
    aoAgua(ml) {
      const n = Math.min(8, Math.round(ml / 250));
      if (n === cheios) return;
      const subindo = cheios < n;
      celulas.forEach((c, i) => {
        const cheio = i < n;
        c.classList.toggle('cheio', cheio);
        if (cheio && subindo) { c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; c.style.animationDelay = Math.max(0, i - cheios - 1) * 70 + 'ms'; }
      });
      cheios = n;
    },
  };
  let ultimo = '00:00';
  addEventListener('resize', () => desenhar(ultimo));
})();
