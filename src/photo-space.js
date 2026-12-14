const TAU = 2 * Math.PI;

export function makePhotoSpace(layer, highlightedIds, onSelect) {
  const cards = [...layer.querySelectorAll('button[data-photo]')].map(button => ({
    button, id: button.dataset.photo, x: NaN, y: NaN, scale: .28, angle: 0, placed: false,
  }));
  const treeSlots = [
    [-.38, .30], [.38, .397], [-.30, .486], [.46, .583], [-.48, .641],
    [.13, .698], [.45, .756], [-.14, .373], [.15, .543],
  ];
  const treeOrder = new Map(highlightedIds.map((id, i) => [id, i]));
  let mode = 'opening';
  let center = null;

  layer.addEventListener('click', event => {
    const button = event.target.closest('button[data-photo]');
    if (button) onSelect(button.dataset.photo);
  });

  function setMode(next) {
    mode = next;
    layer.hidden = next === 'opening';
    const inTree = next === 'tree';
    for (const card of cards) {
      card.button.hidden = next === 'opening' || (inTree && !treeOrder.has(card.id));
      if (!inTree) card.button.classList.remove('featured-memory');
      else card.button.classList.toggle('featured-memory', !card.button.hidden);
    }
  }

  function render(width, height, rotation, progress, freeze) {
    if (mode === 'opening' || !width || !height) return;
    const compact = width < 600;
    const columns = Math.min(cards.length || 1, width < 600 ? 4 : width < 900 ? 6 : 7);
    const rows = Math.max(1, Math.ceil(cards.length / columns));
    const activeHeight = height * (compact ? .62 : .65);
    const rowHeight = activeHeight / rows;
    const galleryWidth = Math.min(width * .92, 950);
    const colWidth = galleryWidth / columns;
    const tile = Math.min(colWidth * .73, rowHeight * .7, compact ? 78 : 122);
    const treeWidth = Math.min(width * .86, height * .46);
    const treeTile = Math.min(compact ? 66 : 88, width * .154, height * .074);
    const ringX = Math.min(width * (compact ? .405 : .30), height * .65);
    const ringY = height * .27;
    const ringTile = Math.min(compact ? 38 : 57, width * .092, height * .055);
    let nearest = Infinity;
    center = null;

    cards.forEach((card, index) => {
      if (card.button.hidden) return;
      let x, y, angle, scale, size, z;
      if (mode === 'tree') {
        const slot = treeSlots[treeOrder.get(card.id) % treeSlots.length];
        const shimmer = Math.sin(rotation * 1.4 + index * 1.9);
        x = width / 2 + treeWidth * (slot[0] + shimmer * .045);
        y = height * slot[1] + shimmer * height * .008;
        scale = .91 + shimmer * .12;
        angle = (index % 3 - 1) * 9 + shimmer * 3;
        size = treeTile;
        z = shimmer;
      } else if (mode === 'galaxy') {
        const row = Math.floor(index / columns);
        const column = index % columns;
        const rowCount = Math.min(columns, cards.length - row * columns);
        const phase = column / columns * TAU + rotation + row * .61;
        const roll = Math.sin(phase);
        z = Math.cos(phase);
        x = width / 2 + (column - (rowCount - 1) / 2) * colWidth + roll * colWidth * .078;
        y = height * (compact ? .20 : .18) + (row + .5) * rowHeight + roll * rowHeight * .08;
        angle = ((index * 7) % 13 - 6) * 1.32 + roll * 2.5;
        scale = .91 + z * .088;
        size = tile;
      } else {
        const phase = index / cards.length * TAU + rotation * .65;
        const lean = Math.cos(phase);
        z = lean;
        x = width / 2 + Math.sin(phase) * ringX;
        y = height * .485 + lean * ringY + Math.sin(phase) * height * .033;
        angle = Math.sin(phase) * 15;
        scale = .75 + .16 * (lean + 1);
        size = ringTile;
      }

      const stagger = mode === 'tree' ? .56 + index % 4 * .045 : mode === 'galaxy' ? (index % columns) * .048 + Math.floor(index / columns) * .022 : .44 + index / (cards.length || 1) * .20;
      const reveal = freeze ? 1 : Math.max(0, Math.min(1, (progress - stagger) / (1 - stagger)));
      const smooth = 1 - (1 - reveal) ** 3;
      const lerp = freeze ? 1 : .21;
      if (!Number.isFinite(card.x)) { card.x = width / 2; card.y = height * .59; }
      if (reveal > 0) card.placed = true;
      card.x += (x - card.x) * lerp * smooth;
      card.y += (y - card.y) * lerp * smooth;
      card.angle += (angle - card.angle) * lerp;
      card.scale += (scale - card.scale) * lerp;
      const element = card.button;
      element.style.width = `${Math.round(size)}px`;
      element.style.transform = `translate3d(${card.x.toFixed(2)}px,${card.y.toFixed(2)}px,0) translate(-50%,-50%) rotate(${card.angle.toFixed(2)}deg) scale(${(card.scale * (.42 + .58 * smooth)).toFixed(3)})`;
      element.style.opacity = reveal > 0 ? String(Math.min(1, smooth * 1.5)) : card.placed && mode !== 'tree' ? '.36' : '0';
      element.style.zIndex = Math.round(10 + z * 5 + (mode === 'tree' ? 5 : 0));
      const ready = freeze || reveal > .64;
      if (element.inert !== !ready) element.inert = !ready;
      element.style.pointerEvents = ready ? 'auto' : 'none';
      if (ready) {
        const distance = Math.hypot(x - width / 2, y - height / 2);
        if (distance < nearest) { nearest = distance; center = card.id; }
      }
    });
  }

  return { setMode, render, focus: () => center };
}
