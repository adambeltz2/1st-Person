// Field Codex: lore pages for the Warlands story (see docs/CAMPAIGN.md).
// A page unlocks when the player meets the person in it. The unlocks come from
// saves the game already keeps: the champion profile and the war camp win tally.
// The enemy and legendary pages below them live in bestiary.js.
import {
  BESTIARY_KEY, FOUND_KEY, LOOT_KEY, bestiaryHTML, bestiaryPages, metKinds, foundNames, legendaryHTML, legendaryPages,
  metLoot, lootPages, lootPageHTML,
} from './bestiary.js';

export const CODEX_PAGES = [
  {
    id: 'vey',
    land: 'THE WAR CAMP',
    name: 'MARSHAL VEY',
    text: 'Vey keeps the Ashen Choir, and the Choir runs the Pit. The Pit is not a prison. It is a trial. Vey needs a champion for a war above ground. When you break The Pulpit, she is waiting at the top. She sends you out from her war camp to break three warlords. Glory is the only pay she gives.',
    hint: 'Become champion of the Pit to meet her.',
  },
  {
    id: 'ironmother',
    land: 'THE SALT GRAVES',
    name: 'KORRAG, THE IRON MOTHER',
    text: 'Korrag holds the salt flats with wrecking crews. When her crews fail her, she rides out in the Crusher, her war engine. Its plating turns most shots. Shoot the rider or break its wheels, and bait it into rock to stun it. She was the first warlord, and she came out of the Pit like you.',
    hint: 'Win both missions at the war camp to draw her out.',
  },
  {
    id: 'titheking',
    land: 'THE TOLL KEEP',
    name: 'OSKEL, THE TITHE KING',
    text: 'Oskel holds the only road across the Warlands. He charges a toll in blood, and his gunners fight from behind walls and traps. He came out of the same Pit as you.',
    hint: 'The toll road is still closed. Not met yet.',
  },
  {
    id: 'cinder',
    land: 'THE PYRE WOOD',
    name: 'SISTER CINDER',
    text: 'Sister Cinder holds a forest that never stops burning. She fights with fire, fast packs and smoke. She came out of the same Pit as you.',
    hint: 'The Pyre Wood is still closed. Not met yet.',
  },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Which story pages the player has met. `won` is the war camp save's win tally.
export function metPages({ champion = false, won = null } = {}) {
  const w = won || {};
  return { vey: !!champion, ironmother: (w.hunt || 0) > 0 && (w.hold || 0) > 0 };
}

export function codexPages(met) {
  const unlocked = metPages(met);
  return CODEX_PAGES.map((p) => ({ ...p, unlocked: !!unlocked[p.id] }));
}

export function pageHTML(page) {
  const head = `<div class="codex-kicker">${esc(page.land)}</div><h3>${esc(page.name)}</h3>`;
  if (!page.unlocked) return `<article class="codex-page locked" data-page="${page.id}">${head}<p class="codex-hint">${esc(page.hint)}</p></article>`;
  return `<article class="codex-page unlocked" data-page="${page.id}">${head}<p>${esc(page.text)}</p></article>`;
}

export function createCodex({ els, state, champion, warWins, audio, ensurePadFocus, readStorage, writeStorage, enemyArt }) {
  let from = 'menu'; // the screen that comes back when the codex closes
  let met = null; // enemy kinds met on this device
  const seen = () => (met ||= metKinds(readStorage(BESTIARY_KEY)));

  let found = null; // legendaries found on this device
  const collected = () => (found ||= foundNames(readStorage(FOUND_KEY)));

  let lootMet = null; // gun types and gear slots picked up on this device
  const lootSeen = () => (lootMet ||= metLoot(readStorage(LOOT_KEY)));

  // Record a picked-up gun or gear piece: its type or slot page, and its own page if legendary.
  function find(item) {
    if (!item) return;
    if (typeof item === 'object') {
      const key = item.kind === 'gear' ? `gear:${item.slot}` : `gun:${item.type}`;
      if (!lootSeen().has(key) && metLoot([key]).size) {
        lootSeen().add(key);
        writeStorage(LOOT_KEY, [...lootSeen()]);
      }
      if (item.rarity !== 'legendary') return;
      item = item.name;
    }
    if (collected().has(item) || !foundNames([item]).size) return;
    found.add(item);
    writeStorage(FOUND_KEY, [...found]);
  }

  // Called as enemies appear, so it only writes for a new kind.
  function meet(kind) {
    if (seen().has(kind) || !metKinds([kind]).size) return;
    met.add(kind);
    writeStorage(BESTIARY_KEY, [...met]);
  }

  function render() {
    const pages = codexPages({ champion: champion.isChampion(), won: warWins() });
    const found = pages.filter((p) => p.unlocked).length;
    if (els.codexCount) els.codexCount.textContent = `${found} / ${pages.length} PAGES FOUND`;
    if (els.codexPages) els.codexPages.innerHTML = pages.map(pageHTML).join('');
    const foes = bestiaryPages(seen());
    if (els.bestiaryCount) els.bestiaryCount.textContent = `${foes.filter((p) => p.unlocked).length} / ${foes.length} MET`;
    if (els.bestiaryPages) {
      els.bestiaryPages.innerHTML = foes.map(bestiaryHTML).join('');
      // Met enemies show their model picture; it is drawn in idle time after the page opens.
      if (enemyArt) for (const p of foes) if (p.unlocked) enemyArt.paint(els.bestiaryPages.querySelector(`.codex-art[data-art="${p.kind}"]`), p.kind);
    }
    const kit = lootPages(lootSeen());
    if (els.lootCount) els.lootCount.textContent = `${kit.filter((p) => p.unlocked).length} / ${kit.length} MET`;
    if (els.lootPages) els.lootPages.innerHTML = kit.map(lootPageHTML).join('');
    const loot = legendaryPages(collected());
    if (els.legendaryCount) els.legendaryCount.textContent = `${loot.filter((p) => p.unlocked).length} / ${loot.length} FOUND`;
    if (els.legendaryPages) els.legendaryPages.innerHTML = loot.map(legendaryHTML).join('');
  }

  // `origin` is 'menu' or 'paused'.
  function open(origin = 'menu') {
    if (state.codexOpen) return;
    from = origin === 'paused' ? 'paused' : 'menu';
    state.codexOpen = true;
    render();
    if (from === 'paused') els.pause.classList.add('hidden');
    else els.menu.classList.add('hidden');
    els.codex.classList.remove('hidden');
    if (els.codexScroll) els.codexScroll.scrollTop = 0;
    if (ensurePadFocus) ensurePadFocus(true);
    audio.ui();
  }

  function close() {
    if (!state.codexOpen) return;
    state.codexOpen = false;
    els.codex.classList.add('hidden');
    if (from === 'paused' && state.mode === 'paused') els.pause.classList.remove('hidden');
    else if (state.mode === 'menu') els.menu.classList.remove('hidden');
    // The focus ring returns to the screen behind through syncScreenFocus().
    audio.ui();
  }

  // Hide the screen at once, with no focus or sound (a run started, or the title was chosen).
  function reset() {
    state.codexOpen = false;
    if (els.codex) els.codex.classList.add('hidden');
  }

  return { open, close, reset, render, meet, find, isOpen: () => !!state.codexOpen };
}
