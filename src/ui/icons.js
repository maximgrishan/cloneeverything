const SVG_ATTRS = 'viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const PATHS = {
  pick: '<path d="M3 2.5l4.2 10.5 1.7-3.8 3.8-1.7L3 2.5z"/><path d="M9.5 9.5l3.5 3.5"/>',
  studio: '<path d="M9.5 2.5h4v4"/><path d="M13.5 2.5L8 8"/><path d="M6.5 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3"/>',
  close: '<path d="M4 4l8 8"/><path d="M12 4l-8 8"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M3.5 10.5H3a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v.5"/>',
  check: '<path d="M3.2 8.5l3 3 6.6-6.8"/>',
  save: '<path d="M3.5 2.5h9a1 1 0 0 1 1 1v10.2l-5.5-3.2-5.5 3.2V3.5a1 1 0 0 1 1-1z"/>',
  saveFilled: '<path d="M3.5 2.5h9a1 1 0 0 1 1 1v10.2l-5.5-3.2-5.5 3.2V3.5a1 1 0 0 1 1-1z" fill="currentColor"/>',
  star: '<path d="M8 2.2l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6L8 2.2z"/>',
  starFilled: '<path d="M8 2.2l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6L8 2.2z" fill="currentColor"/>',
  download: '<path d="M8 2.5v7.5"/><path d="M5 7.5l3 3 3-3"/><path d="M2.5 12.5h11"/>',
  upload: '<path d="M8 10V2.5"/><path d="M5 5.5l3-3 3 3"/><path d="M2.5 12.5h11"/>',
  trash: '<path d="M3 4.5h10"/><path d="M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5"/><path d="M4.2 4.5l.6 8.3a1 1 0 0 0 1 .9h4.4a1 1 0 0 0 1-.9l.6-8.3"/>',
  edit: '<path d="M11.2 2.4a1.5 1.5 0 0 1 2.1 2.1L6 11.8l-3 .7.7-3 7.5-7.1z"/>',
  inspector: '<rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M2 6h12"/><path d="M7 6v7.5"/>',
  library: '<path d="M2.5 5.2L8 2.5l5.5 2.7L8 8 2.5 5.2z"/><path d="M2.5 8.5L8 11.2l5.5-2.7"/><path d="M2.5 11.5L8 14.2l5.5-2.7"/>',
  search: '<circle cx="7.2" cy="7.2" r="4.5"/><path d="M10.6 10.6l2.9 2.9"/>',
  open: '<path d="M5 3.5h7.5V11"/><path d="M12.5 3.5L4 12"/>',
  globe: '<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11"/><path d="M8 2.5c1.7 1.6 2.5 3.5 2.5 5.5S9.7 11.9 8 13.5C6.3 11.9 5.5 10 5.5 8S6.3 4.1 8 2.5z"/>',
};

export function icon(name, size = 14) {
  const path = PATHS[name] || '';
  return `<svg class="ui-icon" width="${size}" height="${size}" ${SVG_ATTRS}>${path}</svg>`;
}
