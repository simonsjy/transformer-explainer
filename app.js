/* =====================================================
   Transformer Explainer — app.js
   All interactive logic
   ===================================================== */

'use strict';

/* ─── Utilities ─── */
const $ = id => document.getElementById(id);
const qs = (sel, ctx = document) => ctx.querySelector(sel);
const qsa = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function hslToRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/* =====================================================
   1. NAV — scroll highlight + glass effect
   ===================================================== */
(function initNav() {
  const nav = $('nav');
  const links = qsa('.nav-links a');
  const sections = qsa('section[id]');

  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 20);

    let current = '';
    sections.forEach(s => {
      if (window.scrollY >= s.offsetTop - 100) current = s.id;
    });
    links.forEach(a => {
      a.classList.toggle('active', a.getAttribute('href') === '#' + current);
    });
  }, { passive: true });
})();

/* =====================================================
   2. HERO CANVAS — rotating attention-like graph
   ===================================================== */
(function initHeroCanvas() {
  const canvas = $('heroCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2;
  const N = 8;
  const R = 140;

  let angle = 0;
  const nodes = Array.from({ length: N }, (_, i) => ({
    label: ['I', 'love', 'to', 'learn', 'deep', 'neural', 'net', 'work'][i],
    x: 0, y: 0,
  }));

  // attention weights — random-ish, sum to ~1 per row
  const weights = Array.from({ length: N }, (_, i) =>
    Array.from({ length: N }, (_, j) => Math.exp(-0.5 * Math.abs(i - j) + Math.random() * 0.6))
  );
  weights.forEach(row => {
    const s = row.reduce((a, b) => a + b, 0);
    row.forEach((_, j) => row[j] /= s);
  });

  function draw(ts) {
    angle = ts / 12000;
    ctx.clearRect(0, 0, W, H);

    // compute node positions
    nodes.forEach((n, i) => {
      const a = (2 * Math.PI * i) / N + angle;
      n.x = cx + R * Math.cos(a);
      n.y = cy + R * Math.sin(a);
    });

    // draw attention arcs
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        if (i === j) continue;
        const w = weights[i][j];
        if (w < 0.06) continue;
        ctx.beginPath();
        ctx.moveTo(nodes[i].x, nodes[i].y);
        // slight curve via control point
        const mx = (nodes[i].x + nodes[j].x) / 2 + (nodes[j].y - nodes[i].y) * 0.2;
        const my = (nodes[i].y + nodes[j].y) / 2 - (nodes[j].x - nodes[i].x) * 0.2;
        ctx.quadraticCurveTo(mx, my, nodes[j].x, nodes[j].y);
        ctx.strokeStyle = `rgba(88,166,255,${w * 0.55})`;
        ctx.lineWidth = w * 3;
        ctx.stroke();
      }
    }

    // draw nodes
    nodes.forEach((n, i) => {
      const pulse = 0.85 + 0.15 * Math.sin(ts / 600 + i * 0.8);
      ctx.beginPath();
      ctx.arc(n.x, n.y, 22 * pulse, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(n.x, n.y, 4, n.x, n.y, 22);
      grad.addColorStop(0, 'rgba(88,166,255,.45)');
      grad.addColorStop(1, 'rgba(88,166,255,.05)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(88,166,255,.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#e6edf3';
      ctx.font = `bold 11px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.label, n.x, n.y);
    });

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();

/* =====================================================
   3. RNN ANIMATION
   ===================================================== */
(function initRnnAnim() {
  const cells = qsa('.rnn-cell');
  let idx = 0;
  setInterval(() => {
    cells.forEach(c => c.classList.remove('active'));
    cells[idx].classList.add('active');
    idx = (idx + 1) % cells.length;
  }, 700);
})();

/* =====================================================
   4. ARCHITECTURE — module click panel
   ===================================================== */
(function initArchitecture() {
  const panel = $('modulePanelContent');
  const blocks = qsa('[data-module]');

  const info = {
    'self-attn': {
      title: 'Multi-Head Self-Attention（Encoder）',
      body: `<p>Encoder 中每个 token 可以关注序列中的所有其他 token，包括自身。</p>
             <ul>
               <li>Q、K、V 均来自同一个输入序列</li>
               <li>8 个 Head 并行，各自学习不同的注意力模式</li>
               <li>d_k = d_v = 64，d_model = 512</li>
               <li>可捕获任意距离的全局依赖</li>
             </ul>
             <p class="formula-box">$\\text{Attention}(Q,K,V)=\\text{softmax}\\!\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$</p>`,
    },
    'cross-attn': {
      title: 'Cross-Attention（Encoder-Decoder）',
      body: `<p>Decoder 中用于融合 Encoder 的输出信息。</p>
             <ul>
               <li>Q 来自 Decoder 上一层</li>
               <li>K、V 来自 Encoder 的最终输出 z</li>
               <li>Decoder 的每个位置可以关注输入序列的所有位置</li>
               <li>这是"翻译对齐"能力的核心</li>
             </ul>`,
    },
    'masked-attn': {
      title: 'Masked Multi-Head Attention（Decoder）',
      body: `<p>自回归生成时，第 t 步只能看到前 t-1 步的输出。</p>
             <ul>
               <li>用上三角掩码矩阵屏蔽未来位置</li>
               <li>被屏蔽位置的注意力分数设为 <code>-∞</code></li>
               <li>经 Softmax 后被屏蔽位置权重 ≈ 0</li>
               <li>保证训练和推理的一致性</li>
             </ul>`,
    },
    'feedforward': {
      title: 'Position-wise Feed-Forward Network (FFN)',
      body: `<p>在每个位置独立应用的两层全连接网络。</p>
             <p class="formula-box">$\\text{FFN}(x)=\\max(0, xW_1+b_1)W_2+b_2$</p>
             <ul>
               <li>内层维度 d_ff = 2048（是 d_model 的 4 倍）</li>
               <li>每个位置独立计算（position-wise）</li>
               <li>引入非线性变换，增强表达能力</li>
               <li>ReLU 激活函数</li>
             </ul>`,
    },
    'embedding': {
      title: 'Input / Output Embedding',
      body: `<p>将 token ID 映射为连续的向量表示。</p>
             <ul>
               <li>词表大小约 37000（BPE 分词）</li>
               <li>嵌入维度 d_model = 512</li>
               <li>Encoder 和 Decoder 共享嵌入权重矩阵</li>
               <li>权重乘以 √d_model 进行缩放</li>
             </ul>`,
    },
    'positional': {
      title: 'Positional Encoding',
      body: `<p>为每个位置注入唯一的位置信息向量。</p>
             <p class="formula-box">$PE_{(pos,2i)}=\\sin\\!\\left(\\frac{pos}{10000^{2i/d_{model}}}\\right)$</p>
             <ul>
               <li>使用固定的正弦/余弦函数，无需学习</li>
               <li>与词嵌入相加（非拼接）</li>
               <li>支持比训练时更长的序列（外推性）</li>
               <li>不同频率的周期从 2π 到 10000·2π</li>
             </ul>`,
    },
  };

  blocks.forEach(b => {
    b.addEventListener('click', () => {
      const key = b.dataset.module;
      if (!info[key]) return;
      blocks.forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      panel.innerHTML = `<h4>${info[key].title}</h4>${info[key].body}`;
      // re-render KaTeX in panel
      if (window.renderMathInElement) {
        renderMathInElement(panel, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
          ]
        });
      }
    });

    b.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); }
    });
  });
})();

/* =====================================================
   5. SELF-ATTENTION INTERACTIVE DEMO
   ===================================================== */
(function initSelfAttn() {
  const sentences = [
    ['我', '爱', '学', '习', '机', '器', '学', '习'],
    ['The', 'cat', 'sat', 'on', 'the', 'mat'],
    ['它', '使', '翻', '译', '更', '加', '困', '难'],
  ];

  // Fake attention weights per sentence (token × token)
  const fakeWeights = [
    // Sentence 0 — chinese tokens
    [
      [0.55, 0.10, 0.08, 0.07, 0.05, 0.05, 0.05, 0.05],
      [0.10, 0.50, 0.15, 0.05, 0.05, 0.05, 0.05, 0.05],
      [0.06, 0.08, 0.40, 0.18, 0.05, 0.07, 0.10, 0.06],
      [0.06, 0.06, 0.18, 0.42, 0.08, 0.06, 0.08, 0.06],
      [0.05, 0.05, 0.08, 0.10, 0.42, 0.15, 0.08, 0.07],
      [0.05, 0.05, 0.07, 0.06, 0.12, 0.46, 0.12, 0.07],
      [0.05, 0.07, 0.13, 0.10, 0.08, 0.11, 0.40, 0.06],
      [0.05, 0.05, 0.06, 0.07, 0.07, 0.06, 0.06, 0.58],
    ],
    // Sentence 1 — English
    [
      [0.60, 0.20, 0.05, 0.05, 0.05, 0.05],
      [0.15, 0.55, 0.15, 0.05, 0.05, 0.05],
      [0.05, 0.20, 0.50, 0.10, 0.10, 0.05],
      [0.05, 0.08, 0.12, 0.45, 0.15, 0.15],
      [0.05, 0.05, 0.08, 0.15, 0.55, 0.12],
      [0.05, 0.05, 0.05, 0.15, 0.10, 0.60],
    ],
    // Sentence 2 — chinese
    [
      [0.52, 0.16, 0.08, 0.06, 0.06, 0.05, 0.04, 0.03],
      [0.14, 0.48, 0.15, 0.06, 0.06, 0.05, 0.03, 0.03],
      [0.06, 0.12, 0.44, 0.18, 0.07, 0.06, 0.04, 0.03],
      [0.05, 0.06, 0.16, 0.46, 0.12, 0.07, 0.05, 0.03],
      [0.05, 0.06, 0.08, 0.14, 0.44, 0.14, 0.06, 0.03],
      [0.04, 0.05, 0.06, 0.08, 0.15, 0.48, 0.10, 0.04],
      [0.04, 0.04, 0.05, 0.06, 0.07, 0.12, 0.54, 0.08],
      [0.03, 0.03, 0.04, 0.05, 0.06, 0.07, 0.10, 0.62],
    ],
  ];

  let currentSent = 0;
  let selectedTok = null;

  const tokensEl = $('attnTokens');
  const tokensBot = $('attnTokensBottom');
  const canvas = $('attnCanvas');
  const ctx = canvas.getContext('2d');
  const weightsBar = $('attnWeightsBar');

  const COLORS = [
    '#58a6ff', '#bc8cff', '#3fb950', '#f78166',
    '#e3b341', '#f4a261', '#e76f51', '#4fc3f7',
  ];

  function renderTokens(sentIdx) {
    const words = sentences[sentIdx];
    tokensEl.innerHTML = '';
    tokensBot.innerHTML = '';
    words.forEach((w, i) => {
      const el = document.createElement('div');
      el.className = 'attn-token';
      el.textContent = w;
      el.dataset.idx = i;
      el.style.setProperty('--tok-color', COLORS[i % COLORS.length]);
      el.addEventListener('click', () => selectToken(i));
      tokensEl.appendChild(el);

      const elB = el.cloneNode(true);
      elB.addEventListener('click', () => selectToken(i));
      tokensBot.appendChild(elB);
    });
    selectedTok = null;
    clearCanvas();
    weightsBar.innerHTML = '<p class="weights-hint">点击上方词语查看注意力分布 ↑</p>';
  }

  function selectToken(idx) {
    selectedTok = idx;
    const words = sentences[currentSent];
    const wrow = fakeWeights[currentSent][idx];

    // update token styling
    qsa('.attn-token', tokensEl).forEach((el, i) => {
      el.classList.toggle('selected', i === idx);
    });

    drawArcs(idx, wrow, words);
    renderWeightsBar(idx, wrow, words);
  }

  function clearCanvas() {
    canvas.width = canvas.offsetWidth || 700;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function drawArcs(fromIdx, weights, words) {
    canvas.width = canvas.offsetWidth || 700;
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const n = words.length;
    const tokW = W / n;
    const cx = i => tokW * i + tokW / 2;

    weights.forEach((w, j) => {
      if (w < 0.03) return;
      const x1 = cx(fromIdx), x2 = cx(j);
      const mid = (x1 + x2) / 2;
      const dip = -H * 0.7 * (0.2 + w);

      ctx.beginPath();
      ctx.moveTo(x1, H);
      ctx.quadraticCurveTo(mid, H + dip, x2, H);
      const col = COLORS[j % COLORS.length];
      ctx.strokeStyle = col + Math.round(clamp(w * 2.5, 0, 1) * 255).toString(16).padStart(2, '0');
      ctx.lineWidth = clamp(w * 10, 0.5, 4);
      ctx.stroke();
    });
  }

  function renderWeightsBar(fromIdx, weights, words) {
    weightsBar.innerHTML = '';
    const sorted = weights
      .map((w, i) => ({ w, i, label: words[i] }))
      .sort((a, b) => b.w - a.w);

    sorted.forEach(({ w, label }) => {
      const row = document.createElement('div');
      row.className = 'weight-row';
      row.innerHTML = `
        <span class="weight-label">${label}</span>
        <div class="weight-bar-bg">
          <div class="weight-bar-fill" style="width:${(w * 100).toFixed(1)}%"></div>
        </div>
        <span class="weight-pct">${(w * 100).toFixed(1)}%</span>`;
      weightsBar.appendChild(row);
    });
  }

  // sentence selector buttons
  qsa('.sent-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentSent = +btn.dataset.sent;
      qsa('.sent-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderTokens(currentSent);
    });
  });

  // resize canvas
  window.addEventListener('resize', () => {
    if (selectedTok !== null) {
      drawArcs(selectedTok, fakeWeights[currentSent][selectedTok], sentences[currentSent]);
    } else {
      clearCanvas();
    }
  });

  renderTokens(0);
})();

/* =====================================================
   6. FORMULA STEPS NAVIGATION
   ===================================================== */
(function initSteps() {
  const items = qsa('.step-item');
  const prevBtn = $('stepPrev');
  const nextBtn = $('stepNext');
  const indicator = $('stepIndicator');
  let step = 0;

  function go(n) {
    items[step].classList.remove('active');
    step = clamp(n, 0, items.length - 1);
    items[step].classList.add('active');
    prevBtn.disabled = step === 0;
    nextBtn.disabled = step === items.length - 1;
    indicator.textContent = `${step + 1} / ${items.length}`;
  }

  prevBtn.addEventListener('click', () => go(step - 1));
  nextBtn.addEventListener('click', () => go(step + 1));
  go(0);
})();

/* =====================================================
   7. SOFTMAX VISUALIZER
   ===================================================== */
(function initSoftmax() {
  const canvas = $('softmaxCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const slider = $('dkSlider');
  const dkVal = $('dkValue');
  const note = $('softmaxNote');

  // fixed raw scores (before scaling)
  const rawScores = [2.8, 1.2, 3.5, 0.5, 2.1, 1.8];
  const labels = ['pos 1', 'pos 2', 'pos 3', 'pos 4', 'pos 5', 'pos 6'];

  function softmax(scores) {
    const max = Math.max(...scores);
    const exps = scores.map(s => Math.exp(s - max));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map(e => e / sum);
  }

  function draw(dk) {
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const scaled = rawScores.map(s => s / Math.sqrt(dk));
    const probs = softmax(scaled);
    const rawProbs = softmax(rawScores);

    const n = probs.length;
    const barW = Math.floor((W - 80) / n / 2 - 8);
    const maxH = H - 60;

    labels.forEach((label, i) => {
      const x1 = 40 + i * (W - 80) / n;
      const x2 = x1 + barW + 8;

      // raw bar (grey)
      const rh = rawProbs[i] * maxH;
      ctx.fillStyle = 'rgba(139,148,158,.3)';
      ctx.fillRect(x1, H - 40 - rh, barW, rh);
      ctx.fillStyle = '#8b949e';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((rawProbs[i] * 100).toFixed(0) + '%', x1 + barW / 2, H - 44 - rh);

      // scaled bar (accent)
      const sh = probs[i] * maxH;
      const intensity = probs[i];
      ctx.fillStyle = `rgba(88,166,255,${0.2 + intensity * 0.6})`;
      ctx.strokeStyle = `rgba(88,166,255,${0.4 + intensity * 0.5})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(x2, H - 40 - sh, barW, sh);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#58a6ff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText((probs[i] * 100).toFixed(0) + '%', x2 + barW / 2, H - 44 - sh);

      // label
      ctx.fillStyle = '#8b949e';
      ctx.font = '10px sans-serif';
      ctx.fillText(label, x1 + barW + 4, H - 22);
    });

    // legend
    ctx.fillStyle = 'rgba(139,148,158,.5)';
    ctx.fillRect(40, 8, 12, 10);
    ctx.fillStyle = '#8b949e';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('未缩放 (d_k=1)', 56, 17);

    ctx.fillStyle = 'rgba(88,166,255,.6)';
    ctx.fillRect(160, 8, 12, 10);
    ctx.fillStyle = '#58a6ff';
    ctx.fillText(`缩放 (÷√${dk})`, 176, 17);

    // entropy calc
    const ent = -probs.reduce((s, p) => s + (p > 0 ? p * Math.log(p) : 0), 0);
    const maxEnt = Math.log(n);
    const sharpness = 1 - ent / maxEnt;

    note.textContent = `d_k = ${dk} → 除以 √${dk} ≈ ${Math.sqrt(dk).toFixed(1)}，分布${sharpness > 0.4 ? '更尖锐（梯度更小）' : '更平滑（梯度更好）'}，熵值 = ${ent.toFixed(2)}`;
  }

  slider.addEventListener('input', () => {
    const dk = +slider.value;
    dkVal.textContent = dk;
    draw(dk);
  });

  draw(64);
})();

/* =====================================================
   8. MULTI-HEAD ATTENTION VISUALIZER
   ===================================================== */
(function initMultiHead() {
  const slider = $('headSlider');
  const headCount = $('headCount');
  const dkPerHead = $('dkPerHead');
  const visual = $('mhVisual');
  const concatBar = $('mhConcatBar');

  const HUE = [210, 270, 140, 15, 45, 20, 185, 300];
  const dModel = 512;

  function render(h) {
    visual.innerHTML = '';
    for (let i = 0; i < h; i++) {
      const hue = HUE[i % HUE.length];
      const el = document.createElement('div');
      el.className = 'mh-head';
      el.style.borderColor = `hsl(${hue},65%,55%)`;
      el.style.color = `hsl(${hue},65%,70%)`;
      el.style.background = `hsla(${hue},65%,40%,.12)`;
      el.style.animationDelay = `${i * 40}ms`;
      el.innerHTML = `<span>Head ${i + 1}</span><small>${dModel / h}d</small>`;
      visual.appendChild(el);
    }
    const pct = (h / 8) * 100;
    concatBar.style.width = pct + '%';
    concatBar.style.maxWidth = '100%';
  }

  slider.addEventListener('input', () => {
    const h = +slider.value;
    headCount.textContent = h;
    dkPerHead.textContent = dModel / h;
    render(h);
  });

  render(8);
})();

/* =====================================================
   9. MASKED ATTENTION MATRIX
   ===================================================== */
(function initMaskMatrix() {
  const container = $('maskMatrix');
  if (!container) return;
  const N = 5;
  const labels = ['I', 'love', 'deep', 'learn', 'ing'];

  container.style.gridTemplateColumns = `auto repeat(${N}, 40px)`;

  // header row
  container.appendChild(document.createElement('div')); // empty corner
  labels.forEach(l => {
    const h = document.createElement('div');
    h.style.cssText = 'font-size:.72rem;color:#8b949e;text-align:center;padding-bottom:4px;';
    h.textContent = l;
    container.appendChild(h);
  });

  // rows
  labels.forEach((rowL, i) => {
    const lbl = document.createElement('div');
    lbl.style.cssText = 'font-size:.72rem;color:#8b949e;padding-right:8px;display:flex;align-items:center;justify-content:flex-end;';
    lbl.textContent = rowL;
    container.appendChild(lbl);

    for (let j = 0; j < N; j++) {
      const cell = document.createElement('div');
      cell.className = 'mask-cell ' + (j <= i ? 'allowed' : 'blocked');
      cell.textContent = j <= i ? '✓' : '✗';
      cell.title = j <= i ? `${rowL} ↔ ${labels[j]}: 允许` : `${rowL} → ${labels[j]}: 屏蔽`;
      container.appendChild(cell);
    }
  });
})();

/* =====================================================
   10. POSITIONAL ENCODING HEATMAP
   ===================================================== */
(function initPECanvas() {
  const canvas = $('peCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const maxPosSlider = $('peMaxPos');
  const dimSlider = $('peDim');
  const maxPosVal = $('peMaxPosVal');
  const dimVal = $('peDimVal');

  function draw(maxPos, dim) {
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const cellW = W / dim;
    const cellH = H / maxPos;

    for (let pos = 0; pos < maxPos; pos++) {
      for (let i = 0; i < dim; i++) {
        const angle = pos / Math.pow(10000, (2 * Math.floor(i / 2)) / dim);
        const val = i % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
        // map [-1, 1] → color
        const t = (val + 1) / 2; // 0..1
        const r = Math.round(lerp(31, 88, t));
        const g = Math.round(lerp(31, 166, t));
        const b = Math.round(lerp(85, 255, t));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(i * cellW, pos * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }
  }

  function update() {
    const mp = +maxPosSlider.value;
    const d = +dimSlider.value;
    maxPosVal.textContent = mp;
    dimVal.textContent = d;
    draw(mp, d);
  }

  maxPosSlider.addEventListener('input', update);
  dimSlider.addEventListener('input', update);
  update();
})();

/* =====================================================
   11. LEARNING RATE SCHEDULE
   ===================================================== */
(function initLRCanvas() {
  const canvas = $('lrCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const dModel = 512;
  const warmup = 4000;
  const steps = 20000;

  ctx.clearRect(0, 0, W, H);

  const pad = { t: 20, r: 20, b: 30, l: 50 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  function lr(step) {
    if (step === 0) return 0;
    return Math.pow(dModel, -0.5) * Math.min(Math.pow(step, -0.5), step * Math.pow(warmup, -1.5));
  }

  const lrs = Array.from({ length: steps }, (_, i) => lr(i + 1));
  const maxLR = Math.max(...lrs);

  // Grid lines
  ctx.strokeStyle = 'rgba(48,54,61,.8)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + ph - i * ph / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.fillStyle = '#8b949e';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText((maxLR * i / 4 * 1000).toFixed(1) + 'e-3', pad.l - 4, y + 3);
  }

  // warmup line
  const wx = pad.l + (warmup / steps) * pw;
  ctx.strokeStyle = 'rgba(227,179,65,.35)';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(wx, pad.t);
  ctx.lineTo(wx, pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e3b341';
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('warmup', wx, pad.t - 4);

  // LR curve
  ctx.beginPath();
  lrs.forEach((l, i) => {
    const x = pad.l + (i / steps) * pw;
    const y = pad.t + ph - (l / maxLR) * ph;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  const grad = ctx.createLinearGradient(pad.l, 0, pad.l + pw, 0);
  grad.addColorStop(0, '#3fb950');
  grad.addColorStop(warmup / steps, '#58a6ff');
  grad.addColorStop(1, '#bc8cff');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2;
  ctx.stroke();

  // X axis labels
  ctx.fillStyle = '#8b949e';
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'center';
  [0, 5000, 10000, 15000, 20000].forEach(s => {
    const x = pad.l + (s / steps) * pw;
    ctx.fillText(s === 0 ? '0' : s / 1000 + 'k', x, pad.t + ph + 16);
  });

  ctx.fillText('Training Steps', pad.l + pw / 2, H - 2);
})();

/* =====================================================
   12. QUIZ
   ===================================================== */
const quizData = [
  {
    q: 'Transformer 中 Scaled Dot-Product Attention 为什么要除以 √d_k？',
    opts: [
      '防止点积值过大，使 softmax 进入梯度极小的饱和区',
      '减少计算复杂度',
      '让注意力分数始终为正数',
      '与 Layer Norm 保持一致',
    ],
    ans: 0,
    exp: '当 d_k 较大时，点积的方差约为 d_k，导致 softmax 输入极大，梯度接近 0。除以 √d_k 使方差归一化为 1，保持梯度良好。',
  },
  {
    q: 'Multi-Head Attention 中每个 Head 的 d_k 是多少（论文默认配置）？',
    opts: ['64', '512', '128', '256'],
    ans: 0,
    exp: 'h=8，d_model=512，所以 d_k = d_v = 512/8 = 64。',
  },
  {
    q: 'Decoder 中的 Masked Multi-Head Attention 屏蔽未来位置的方法是？',
    opts: [
      '将未来位置的注意力分数设为 -∞，softmax 后权重接近 0',
      '直接删除未来位置的 token',
      '将未来位置的 Value 置零',
      '增加额外的掩码 token',
    ],
    ans: 0,
    exp: '在 softmax 之前，将未来位置的得分设为 -∞（实现中通常为一个很大的负数如 -1e9），经 softmax 后这些位置的权重趋向 0。',
  },
  {
    q: 'Transformer（big）在 EN-DE 翻译任务的 BLEU 分数是？',
    opts: ['28.4', '25.16', '23.0', '30.5'],
    ans: 0,
    exp: 'Transformer (big) 达到 28.4 BLEU，当时超过所有之前方法，成为新的 SOTA。',
  },
  {
    q: '位置编码 PE 与词嵌入如何结合？',
    opts: ['相加（element-wise add）', '拼接（concatenate）', '点乘', '通过门控机制加权'],
    ans: 0,
    exp: '论文中将位置编码与词嵌入直接相加，保持维度不变，避免拼接导致维度增大。',
  },
  {
    q: 'Transformer 论文中学习率调度的 warmup_steps 是多少？',
    opts: ['4000', '1000', '10000', '8000'],
    ans: 0,
    exp: '论文使用 warmup_steps=4000，前 4000 步线性增加学习率，之后按 step^{-0.5} 衰减。',
  },
];

function initQuiz() {
  const container = $('quizContainer');
  const result = $('quizResult');
  const scoreEl = $('quizScore');

  result.style.display = 'none';
  container.innerHTML = '';

  let answers = new Array(quizData.length).fill(null);

  quizData.forEach((q, qi) => {
    const card = document.createElement('div');
    card.className = 'quiz-question';

    const optsHtml = q.opts.map((o, oi) =>
      `<button class="quiz-opt" data-qi="${qi}" data-oi="${oi}">${o}</button>`
    ).join('');

    card.innerHTML = `
      <div class="quiz-q-num">Q${qi + 1} / ${quizData.length}</div>
      <div class="quiz-q-text">${q.q}</div>
      <div class="quiz-options">${optsHtml}</div>
      <div class="quiz-feedback" id="qfb-${qi}"></div>`;

    container.appendChild(card);
  });

  // delegate clicks
  container.addEventListener('click', e => {
    const btn = e.target.closest('.quiz-opt');
    if (!btn) return;
    const qi = +btn.dataset.qi;
    const oi = +btn.dataset.oi;
    if (answers[qi] !== null) return;

    answers[qi] = oi;
    const correct = oi === quizData[qi].ans;
    const siblings = qsa(`.quiz-opt[data-qi="${qi}"]`);
    siblings.forEach(b => {
      b.disabled = true;
      if (+b.dataset.oi === quizData[qi].ans) b.classList.add('correct');
      else if (+b.dataset.oi === oi && !correct) b.classList.add('wrong');
    });

    const fb = $(`qfb-${qi}`);
    fb.className = `quiz-feedback show ${correct ? 'correct' : 'wrong'}`;
    fb.textContent = (correct ? '✓ 正确！' : '✗ 错误。') + ' ' + quizData[qi].exp;

    // check if all answered
    if (answers.every(a => a !== null)) {
      setTimeout(showResult, 600);
    }
  });

  function showResult() {
    const score = answers.filter((a, i) => a === quizData[i].ans).length;
    result.style.display = 'block';
    scoreEl.textContent = `${score} / ${quizData.length}`;
    const msg = score === quizData.length ? '满分！你完全掌握了 Transformer！' :
                score >= 4 ? '优秀！对 Transformer 有很深的理解。' :
                score >= 2 ? '还不错，继续复习论文的细节。' : '需要多阅读论文内容。';
    const msgEl = document.createElement('p');
    msgEl.style.cssText = 'font-size:.95rem;color:#8b949e;margin-top:8px;';
    msgEl.textContent = msg;
    scoreEl.after(msgEl);
    result.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

/* =====================================================
   13. SCROLL REVEAL
   ===================================================== */
(function initScrollReveal() {
  const targets = qsa('.section-inner > *, .comparison-cards, .insight-box, .arch-container, .residual-explain, .qkv-intro, .self-attn-demo, .formula-steps, .softmax-viz, .multihead-demo, .head-roles, .masked-explain, .pe-why, .pe-heatmap-container, .pe-combine, .training-grid, .impact-section, .quiz-container');

  targets.forEach(el => el.classList.add('reveal'));

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.08 });

  targets.forEach(el => obs.observe(el));
})();

/* =====================================================
   14. ATTENTION LINES in TF viz (background section)
   ===================================================== */
(function initAttnLines() {
  const container = $('attnLines');
  if (!container) return;
  const toks = qsa('.tf-tok');
  const n = toks.length;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;overflow:visible;';
  container.style.position = 'relative';
  container.appendChild(svg);

  function drawLines() {
    svg.innerHTML = '';
    toks.forEach((t1, i) => {
      toks.forEach((t2, j) => {
        if (i >= j) return;
        const r1 = t1.getBoundingClientRect();
        const r2 = t2.getBoundingClientRect();
        const pr = container.parentElement.getBoundingClientRect();
        const x1 = r1.left + r1.width / 2 - pr.left;
        const x2 = r2.left + r2.width / 2 - pr.left;
        const y1 = r1.top - pr.top;
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', x1); line.setAttribute('y1', y1 + r1.height / 2);
        line.setAttribute('x2', x2); line.setAttribute('y2', y1 + r1.height / 2);
        line.setAttribute('stroke', 'rgba(63,185,80,.25)');
        line.setAttribute('stroke-width', '1.5');
        svg.appendChild(line);
      });
    });
  }

  setTimeout(drawLines, 200);
  window.addEventListener('resize', drawLines);
})();

/* ─── Initialize quiz on load ─── */
document.addEventListener('DOMContentLoaded', () => {
  initQuiz();
});
