// The workshop: everything about the robot, with a live preview. A tap tries something on. What the player owns is
// worn at once; everything else shows its price and asks before any points are spent.
import { GROUPS, itemOf, SLOTS } from '../player/RobotCustomization.js';
import { fmt } from '../core/utils.js';
import { head } from './MainMenu.js';
import { ICON, points } from './icons.js';

const LOOK_AT = { head: 'head', eyes: 'head', visor: 'head', antenna: 'head', hat: 'head', eyeColor: 'head', torso: 'upper', arms: 'upper', hands: 'upper', legs: 'legs', feet: 'legs', back: 'back' };

export class CustomizeMenu {
  constructor(ui) { this.ui = ui; this.group = 'Parts'; this.slot = 'head'; }
  get look() { return this.ui.game.trying; }
  get slots() { return Object.entries(SLOTS).filter(([, s]) => s.group === this.group); }
  html() {
    return `<div class="panel shop">${head('Customize Robot', `<span class="wallet" id="s-wallet"></span>`)}
      <div class="tabs" role="tablist">${GROUPS.map((g) => `<button type="button" role="tab" class="tab" data-do="group:${g}">${g}</button>`).join('')}</div>
      <div class="chips" id="s-slots"></div><div class="grid" id="s-items"></div><div class="buybar" id="s-buy"></div></div>
      <p class="turn-tip" id="s-tip">Drag to turn, scroll or pinch to zoom</p>`;
  }
  async enter() {
    const g = this.ui.game;
    g.view.offset(innerWidth > innerHeight ? 0.21 : 0, 0);
    this.ready = false;
    this.fill();
    document.querySelector('#s-items .card')?.focus({ preventScroll: true });
    const again = async () => {
      try { await g.openShop(); this.ready = true; if (g.state === 'shop') g.tryOn(this.slot, this.look[this.slot]); this.buyBar(); } catch (e) {
        const bar = document.getElementById('s-buy');
        if (bar && g.state === 'shop') { bar.innerHTML = `<p>The other parts couldn’t be downloaded.</p><button type="button" class="btn small go" id="s-again">Try again</button>`; document.getElementById('s-again').onclick = again; }
      }
    };
    await again();
  }
  leave() { if (this.ui.game.state === 'shop') this.ui.game.closeShop(); }
  fill() {
    for (const t of document.querySelectorAll('.shop .tab')) { const on = t.dataset.do === `group:${this.group}`; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); }
    document.getElementById('s-slots').innerHTML = this.slots.length > 1 ? this.slots.map(([k, s]) => `<button type="button" class="chip ${k === this.slot ? 'on' : ''}" data-do="slot:${k}">${s.name}</button>`).join('') : '';
    this.ui.game.show(LOOK_AT[this.slot] || 'all');
    this.items();
  }
  items() {
    const S = SLOTS[this.slot], W = this.ui.game.wardrobe, worn = W.look[this.slot], box = document.getElementById('s-items');
    box.className = `grid ${S.paint ? 'paints' : ''}`;
    box.innerHTML = S.items.map((i) => {
      const own = W.owns(this.slot, i.id), on = this.look[this.slot] === i.id, state = worn === i.id ? `<span class="pr used">${ICON.tick}In use</span>` : own ? '<span class="pr own">Yours</span>' : `<span class="pr">${points(fmt(i.price))}</span>`;
      return `<button type="button" class="card ${on ? 'on' : ''}" data-do="item:${i.id}" aria-pressed="${on}">${S.paint ? `<i class="paint ${S.light ? 'light' : ''}" style="--c:${i.color}"></i>` : ''}<span class="nm">${i.name}</span>${i.note ? `<span class="nt">${i.note}</span>` : ''}${state}</button>`;
    }).join('');
    this.buyBar();
  }
  buyBar() {
    const bar = document.getElementById('s-buy');
    if (!bar) return;
    const d = this.ui.save.data, W = this.ui.game.wardrobe, i = itemOf(this.slot, this.look[this.slot]);
    document.getElementById('s-wallet').innerHTML = points(fmt(d.points));
    if (W.owns(this.slot, i.id)) { bar.innerHTML = `<p><b>${i.name}</b>${W.look[this.slot] === i.id ? 'is on your robot.' : ''}</p>`; return; }
    const short = i.price - d.points;
    bar.innerHTML = `<p><b>${i.name}</b>${short > 0 ? `You need ${fmt(short)} more points.` : 'You’re trying it on.'}</p><button type="button" class="btn go" data-do="buy" ${short > 0 ? 'disabled' : ''}>Buy for ${fmt(i.price)}${ICON.blade}</button>`;
  }
  act(act, arg) {
    const g = this.ui.game;
    if (act === 'group') { this.group = arg; this.slot = this.slots[0][0]; this.fill(); document.querySelector('.shop .tab.on')?.focus({ preventScroll: true }); }
    if (act === 'slot') { this.slot = arg; this.fill(); document.querySelector('.shop .chip.on')?.focus({ preventScroll: true }); }
    if (act === 'item') {
      const own = g.wardrobe.owns(this.slot, arg), keep = document.getElementById('s-items').scrollTop;
      if (!g.tryOn(this.slot, arg)) { this.ui.toast('Still loading this part'); return; }
      if (own) g.wardrobe.equip(this.slot, arg);
      this.ui.audio.play(own ? 'servo' : 'click');
      if (own) this.ui.audio.play('point');
      g.animator.mood('curious', 1.2);
      this.items();
      document.getElementById('s-items').scrollTop = keep;
      document.querySelector('#s-items .card.on')?.focus({ preventScroll: true });
    }
    if (act === 'buy') {
      const i = itemOf(this.slot, this.look[this.slot]), left = this.ui.save.data.points - i.price;
      this.ui.ask(`Buy ${i.name}?`, `It costs ${fmt(i.price)} points. You’ll have ${fmt(left)} left.`, 'Buy', () => {
        const wrong = g.wardrobe.buy(this.slot, i.id);
        if (wrong) { this.ui.audio.play('deny'); this.ui.toast(wrong); return; }
        this.ui.audio.play('buy');
        g.animator.play('proud');
        this.items();
        document.querySelector('#s-items .card.on')?.focus({ preventScroll: true });
      });
    }
  }
}
