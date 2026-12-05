'use strict';

const boxesRoot = document.querySelector('#boxes');
const search = document.querySelector('#search');
const missing = document.querySelector('#missing');
const boxPicker = document.querySelector('#box-picker');
const regionList = document.querySelector('#region-list');
const status = document.querySelector('#link-status');
const manualCopy = document.querySelector('#manual-copy');
const progressUrl = document.querySelector('#progress-url');
const ownedCount = document.querySelector('#owned-count');
const slotCount = document.querySelector('#slot-count');
const progressBar = document.querySelector('#collection-progress');
const completionCount = document.querySelector('#complete-boxes');
const percentage = document.querySelector('#percentage');
const viewCount = document.querySelector('#view-count');
const emptyState = document.querySelector('#empty-state');

const atlasColumns = 24;
const regionChoices = new Map();
let progress = new Uint8Array(progressByteCount);
let linkUnreadable = false;
let filterFrame = 0;

function make(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function searchWords(text) {
  const normalized = text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g, '');
  return normalized.match(/#?\d+|[\p{L}\d]+|[♀♂!?]/gu) ?? [];
}

function boxNumber(index) {
  return String(index + 1).padStart(2, '0');
}

function boxCaption(region, label, entries) {
  if (label && label !== 'Meltan & Melmetal') return region + ' · ' + label;

  const first = String(entries[0][1]).padStart(4, '0');
  const last = String(entries.at(-1)[1]).padStart(4, '0');
  const range = '#' + first + (first === last ? '' : '–' + last);
  return [region, label, range].filter(Boolean).join(' · ');
}

function buildBox([region, label, entries], boxIndex) {
  const number = boxNumber(boxIndex);
  const caption = boxCaption(region, label, entries);
  const section = make('section', 'box');
  section.setAttribute('aria-labelledby', 'box-title-' + number);
  const header = make('header', 'box-header');
  const labelGroup = make('div', 'box-label');
  const title = make('h3', '', 'Box ' + number);
  title.id = 'box-title-' + number;
  labelGroup.append(title, make('span', 'box-category', caption));
  const count = make('span', 'box-count');
  header.append(labelGroup, count);
  const grid = make('div', 'slot-grid');
  const slots = entries.map(([name, number, sprite], slotIndex) => {
    const element = make('button', 'slot');
    const index = boxIndex * slotsPerBox + slotIndex;
    element.type = 'button';
    element.dataset.slot = index;
    element.setAttribute('aria-pressed', 'false');
    element.setAttribute('aria-label', name + ', box ' + (boxIndex + 1) + ', slot ' + (slotIndex + 1));
    element.title = name + ' · #' + number;

    const meta = make('span', 'slot-meta');
    meta.setAttribute('aria-hidden', 'true');
    meta.append(make('span', '', String(slotIndex + 1).padStart(2, '0')), make('span', 'checkmark'));
    const icon = make('span', 'sprite');
    icon.setAttribute('aria-hidden', 'true');
    icon.style.setProperty('--sprite-x', (sprite % atlasColumns) * 100 / (atlasColumns - 1) + '%');
    icon.style.setProperty('--sprite-y', (Math.floor(sprite / atlasColumns) % atlasColumns) * 100 / (atlasColumns - 1) + '%');
    icon.dataset.atlas = Math.floor(sprite / (atlasColumns * atlasColumns));
    const caption = make('span', 'slot-caption', name);
    element.append(meta, icon, caption);
    grid.append(element);
    const terms = searchWords([name, region, label].join(' '));
    return { element, index, terms, number };
  });

  for (let index = slots.length; index < slotsPerBox; index++) {
    const vacancy = make('span', 'vacant');
    vacancy.setAttribute('aria-hidden', 'true');
    grid.append(vacancy);
  }

  section.append(header, grid);

  if (!regionChoices.has(region)) {
    const options = document.createElement('optgroup');
    options.label = region;
    boxPicker.append(options);
    const button = make('button', 'region-button', region);
    button.type = 'button';
    button.addEventListener('click', () => jumpToBox(boxIndex));
    regionList.append(button);
    regionChoices.set(region, { options, button });
  }

  const option = document.createElement('option');
  option.value = boxIndex;
  option.text = 'Box ' + number + ' · ' + caption;
  regionChoices.get(region).options.append(option);
  return { section, slots, count, option, region };
}

const boxes = dexCatalog.map(buildBox);
const renderedBoxes = document.createDocumentFragment();
for (const box of boxes) renderedBoxes.append(box.section);
boxesRoot.append(renderedBoxes);
const total = boxes.reduce((count, box) => count + box.slots.length, 0);
slotCount.textContent = total.toLocaleString();
progressBar.max = total;

function announce(message) {
  status.textContent = message;
  status.hidden = !message;
}

function updateProgress() {
  let owned = 0;
  let complete = 0;

  for (const box of boxes) {
    let inBox = 0;
    for (const slot of box.slots) {
      const checked = isOwned(progress, slot.index);
      slot.element.setAttribute('aria-pressed', checked);
      if (checked) inBox++;
    }
    box.count.textContent = inBox + ' / ' + box.slots.length;
    box.section.dataset.complete = inBox === box.slots.length;
    owned += inBox;
    if (inBox === box.slots.length) complete++;
  }

  ownedCount.textContent = owned.toLocaleString();
  progressBar.value = owned;
  completionCount.textContent = complete + ' of ' + boxes.length + ' boxes complete';
  percentage.textContent = Math.floor(owned * 100 / total) + '%';
}

function matchesSearch(slot, words) {
  return words.every(word => {
    if (/^#?\d+$/.test(word)) {
      return slot.number === Number(word.replace('#', ''))
        || (words.length > 1 && !word.startsWith('#') && slot.terms.includes(word));
    }
    if (word.length === 1 && words.length > 1) return slot.terms.includes(word);
    return slot.terms.some(term => term.includes(word));
  });
}

function applyFilters() {
  const words = searchWords(search.value);
  const searching = words.length > 0;
  const filtersOn = searching || missing.checked;
  const visibleRegions = new Set();
  let matched = 0;

  for (const box of boxes) {
    let inBox = 0;

    for (const slot of box.slots) {
      const visible = matchesSearch(slot, words) && (!missing.checked || !isOwned(progress, slot.index));
      slot.element.classList.toggle('filtered-out', !visible);
      if (visible) inBox++;
    }

    box.section.hidden = inBox === 0;
    box.option.disabled = inBox === 0;
    if (inBox) visibleRegions.add(box.region);
    matched += inBox;
  }

  for (const [region, { button }] of regionChoices) {
    button.disabled = !visibleRegions.has(region);
  }

  emptyState.hidden = matched > 0;
  boxesRoot.classList.toggle('filters-on', filtersOn);
  boxesRoot.classList.toggle('search-active', searching);
  viewCount.textContent = filtersOn
    ? matched.toLocaleString() + (matched === 1 ? ' match' : ' matches')
    : boxes.length + ' boxes';
}

function restoreProgress() {
  const decoded = decodeProgress(location.hash);
  linkUnreadable = decoded === null;
  progress = decoded ?? new Uint8Array(progressByteCount);
  manualCopy.hidden = true;
  announce(linkUnreadable ? 'This progress link could not be read. Checking a slot starts a new link.' : '');
  updateProgress();
  applyFilters();
}

function jumpToBox(index) {
  const box = boxes[index];
  const target = box.section.hidden ? boxes.find(item => item.region === box.region && !item.section.hidden) : box;
  if (!target) return;
  target.section.scrollIntoView({ block: 'start' });
  const heading = target.section.querySelector('h3');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

boxesRoot.addEventListener('click', event => {
  const button = event.target.closest('[data-slot]');
  if (!button) return;

  const index = Number(button.dataset.slot);
  setOwned(progress, index, !isOwned(progress, index));
  history.replaceState(null, '', encodeProgress(progress));
  linkUnreadable = false;
  manualCopy.hidden = true;
  announce('');
  updateProgress();

  if (missing.checked) {
    const hadFocus = document.activeElement === button;
    applyFilters();
    if (hadFocus && button.classList.contains('filtered-out')) {
      const next = boxesRoot.querySelector('.box:not([hidden]) .slot:not(.filtered-out)');
      (next || missing).focus({ preventScroll: true });
    }
  }
});

search.addEventListener('input', () => {
  if (search.value.trim()) missing.checked = false;
  cancelAnimationFrame(filterFrame);
  filterFrame = requestAnimationFrame(applyFilters);
});
missing.addEventListener('change', applyFilters);
boxPicker.addEventListener('change', () => {
  const selected = boxPicker.value;
  boxPicker.value = '';
  if (selected !== '') jumpToBox(Number(selected));
});

document.querySelector('#copy-link').addEventListener('click', async () => {
  if (linkUnreadable) {
    announce('This progress link could not be read. Checking a slot starts a new link.');
    return;
  }

  const url = location.href;
  try {
    await navigator.clipboard.writeText(url);
    manualCopy.hidden = true;
    announce('Progress link copied.');
  } catch {
    announce('');
    progressUrl.value = url;
    manualCopy.hidden = false;
    progressUrl.select();
  }
});

window.addEventListener('hashchange', restoreProgress);
restoreProgress();
