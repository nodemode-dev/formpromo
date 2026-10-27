// Keyword category classifier. Buckets an icon (by name + optional tags) into a
// single browsable category. Used at data-build time so every set gets uniform,
// searchable categories like a full icon gallery. Order matters: first match wins,
// so more specific buckets are listed before generic ones.

export const CATEGORY_ORDER = [
  'Arrows & Direction',
  'Navigation & Menus',
  'Media & Playback',
  'Audio & Sound',
  'Communication',
  'Social & Brands',
  'Files & Folders',
  'Text & Editing',
  'Charts & Data',
  'Commerce & Finance',
  'Devices & Hardware',
  'Development & Code',
  'Design & Tools',
  'Layout & Grid',
  'Weather & Nature',
  'Maps & Places',
  'Time & Calendar',
  'Users & People',
  'Security & Privacy',
  'Health & Medical',
  'Food & Drink',
  'Transport & Travel',
  'Shapes & Symbols',
  'Emoji & Faces',
  'Games & Awards',
  'Science & Education',
  'Weather',
  'Alerts & Status',
  'Toggles & Controls',
  'Connectivity',
  'General',
];

// each rule: [category, [substrings...]] — matched against `${name} ${tags}`
const RULES = [
  ['Arrows & Direction', ['arrow', 'chevron', 'caret', 'move', 'expand', 'collapse', 'corner', 'redo', 'undo', 'refresh', 'rotate', 'swap', 'shuffle', 'sort', 'transfer', 'import', 'export', 'download', 'upload', 'log-in', 'log-out', 'sign-in', 'sign-out', 'enter', 'exit', 'forward', 'backward', 'reply', 'share']],
  ['Media & Playback', ['play', 'pause', 'stop', 'record', 'rewind', 'fast-forward', 'skip', 'video', 'film', 'movie', 'clapper', 'camera-reels', 'youtube', 'stream', 'broadcast', 'cast', 'airplay', 'projector', 'clapperboard']],
  ['Audio & Sound', ['music', 'audio', 'sound', 'volume', 'speaker', 'headphone', 'headset', 'mic', 'microphone', 'podcast', 'radio', 'ear', 'note', 'waveform', 'mute', 'bell-off', 'disc', 'vinyl', 'guitar', 'piano', 'drum']],
  ['Communication', ['mail', 'envelope', 'message', 'chat', 'comment', 'inbox', 'send', 'phone', 'call', 'contact', 'at-sign', 'reply', 'forward', 'bell', 'notification', 'megaphone', 'bullhorn', 'announce', 'speech', 'conversation']],
  ['Social & Brands', ['facebook', 'twitter', 'instagram', 'linkedin', 'github', 'gitlab', 'youtube', 'tiktok', 'discord', 'slack', 'telegram', 'whatsapp', 'reddit', 'pinterest', 'snapchat', 'twitch', 'spotify', 'apple', 'google', 'microsoft', 'amazon', 'meta', 'brand', 'logo-', 'dribbble', 'behance', 'medium', 'figma', 'chrome', 'firefox', 'safari', 'edge', 'android', 'windows', 'linux', 'ubuntu']],
  ['Files & Folders', ['file', 'folder', 'document', 'archive', 'zip', 'paperclip', 'attachment', 'clipboard', 'copy', 'paste', 'page', 'sheet', 'book', 'notebook', 'binder', 'drawer', 'trash', 'bin', 'delete', 'save', 'floppy']],
  ['Text & Editing', ['text', 'font', 'bold', 'italic', 'underline', 'strikethrough', 'heading', 'paragraph', 'align', 'list', 'indent', 'quote', 'type', 'pencil', 'pen', 'edit', 'markdown', 'subscript', 'superscript', 'letter-case', 'spellcheck', 'highlighter', 'eraser', 'cursor-text']],
  ['Charts & Data', ['chart', 'graph', 'analytics', 'bar', 'pie', 'trend', 'stats', 'statistic', 'dashboard', 'gauge', 'meter', 'activity', 'pulse', 'diagram', 'histogram', 'scatter', 'candlestick', 'presentation', 'report', 'database', 'table', 'grid-data']],
  ['Commerce & Finance', ['cart', 'shop', 'store', 'bag', 'basket', 'wallet', 'money', 'coin', 'cash', 'credit-card', 'card', 'bank', 'dollar', 'euro', 'pound', 'currency', 'bitcoin', 'ethereum', 'crypto', 'price', 'tag', 'receipt', 'invoice', 'payment', 'checkout', 'gift', 'percent', 'discount', 'sale', 'barcode', 'qr']],
  ['Devices & Hardware', ['phone', 'mobile', 'smartphone', 'tablet', 'laptop', 'desktop', 'monitor', 'computer', 'tv', 'television', 'keyboard', 'mouse', 'printer', 'scanner', 'server', 'cpu', 'chip', 'ram', 'hard-drive', 'ssd', 'usb', 'battery', 'plug', 'power', 'charger', 'router', 'modem', 'webcam', 'gamepad', 'joystick', 'watch', 'device', 'hardware', 'memory']],
  ['Development & Code', ['code', 'terminal', 'console', 'command', 'bug', 'git', 'branch', 'commit', 'merge', 'pull-request', 'repository', 'repo', 'function', 'variable', 'binary', 'braces', 'brackets', 'bracket', 'api', 'webhook', 'sql', 'json', 'html', 'css', 'regex', 'compile', 'debug', 'container', 'docker', 'kubernetes']],
  ['Design & Tools', ['brush', 'palette', 'color', 'droplet', 'eyedropper', 'pipette', 'paint', 'swatch', 'gradient', 'crop', 'layers', 'layer', 'vector', 'bezier', 'pen-tool', 'ruler', 'compass', 'scissors', 'stamp', 'magic', 'wand', 'sparkle', 'sticker', 'frame', 'shapes', 'blend', 'contrast', 'filter', 'aperture', 'focus', 'flip', 'mirror']],
  ['Layout & Grid', ['layout', 'grid', 'column', 'row', 'sidebar', 'panel', 'dashboard-layout', 'kanban', 'board', 'masonry', 'split', 'dock', 'window', 'fullscreen', 'maximize', 'minimize', 'resize', 'stack', 'align-items', 'distribute', 'wrap', 'template', 'container']],
  ['Maps & Places', ['map', 'pin', 'marker', 'location', 'navigation', 'compass', 'globe', 'route', 'road', 'signpost', 'flag', 'gps', 'earth', 'world', 'building', 'home', 'house', 'office', 'store-front', 'landmark', 'castle', 'church', 'hospital', 'school', 'factory', 'warehouse', 'tent', 'mountain']],
  ['Time & Calendar', ['clock', 'time', 'watch', 'timer', 'stopwatch', 'alarm', 'calendar', 'date', 'schedule', 'hourglass', 'history', 'duration', 'day', 'week', 'month', 'year', 'appointment']],
  ['Users & People', ['user', 'person', 'people', 'account', 'profile', 'avatar', 'contact', 'group', 'team', 'member', 'face', 'head', 'baby', 'child', 'man', 'woman', 'human', 'body', 'friends', 'crowd', 'id-card', 'badge']],
  ['Security & Privacy', ['lock', 'unlock', 'key', 'shield', 'security', 'secure', 'privacy', 'password', 'fingerprint', 'scan', 'verified', 'protect', 'guard', 'firewall', 'encrypt', 'vault', 'safe', 'eye-off', 'incognito', 'vpn', 'certificate']],
  ['Health & Medical', ['heart', 'health', 'medical', 'medicine', 'pill', 'capsule', 'syringe', 'vaccine', 'stethoscope', 'hospital', 'ambulance', 'first-aid', 'bandage', 'plaster', 'dna', 'virus', 'bacteria', 'pulse', 'thermometer', 'wheelchair', 'tooth', 'brain', 'lungs', 'bone', 'cross-medical']],
  ['Food & Drink', ['food', 'coffee', 'tea', 'cup', 'mug', 'drink', 'beer', 'wine', 'cocktail', 'bottle', 'pizza', 'burger', 'cake', 'cookie', 'bread', 'egg', 'fruit', 'apple-food', 'banana', 'carrot', 'fish', 'meat', 'ice-cream', 'candy', 'utensils', 'fork', 'knife', 'spoon', 'plate', 'restaurant', 'chef']],
  ['Transport & Travel', ['car', 'truck', 'bus', 'train', 'plane', 'airplane', 'flight', 'ship', 'boat', 'bike', 'bicycle', 'motorcycle', 'scooter', 'taxi', 'rocket', 'fuel', 'gas', 'parking', 'traffic', 'road', 'luggage', 'suitcase', 'passport', 'ticket', 'anchor', 'helicopter', 'tram', 'subway', 'wheel', 'sail']],
  ['Weather & Nature', ['weather', 'sun', 'moon', 'cloud', 'rain', 'snow', 'storm', 'thunder', 'lightning', 'wind', 'tornado', 'fog', 'mist', 'umbrella', 'temperature', 'thermometer', 'star', 'sunrise', 'sunset', 'rainbow', 'droplet', 'flame', 'fire', 'leaf', 'tree', 'flower', 'plant', 'seedling', 'sprout', 'mountain', 'wave', 'water', 'earth-nature', 'bug-nature', 'bird', 'cat', 'dog', 'fish-nature', 'paw']],
  ['Games & Awards', ['game', 'gamepad', 'joystick', 'dice', 'puzzle', 'trophy', 'award', 'medal', 'crown', 'gem', 'diamond', 'chess', 'cards', 'controller', 'target', 'dartboard', 'flag-race', 'rank', 'level', 'coin-game', 'sword', 'shield-game', 'wand-game']],
  ['Science & Education', ['science', 'atom', 'molecule', 'flask', 'beaker', 'test-tube', 'microscope', 'telescope', 'magnet', 'graduation', 'school', 'book', 'library', 'pencil-edu', 'ruler', 'calculator', 'abacus', 'globe-edu', 'lightbulb', 'idea', 'brain', 'formula', 'orbit', 'rocket-edu']],
  ['Shapes & Symbols', ['circle', 'square', 'triangle', 'hexagon', 'pentagon', 'octagon', 'diamond', 'star', 'heart', 'shape', 'polygon', 'oval', 'rectangle', 'cross', 'plus', 'minus', 'check', 'x-', 'dot', 'asterisk', 'hash', 'percent', 'infinity', 'radical', 'sigma', 'pi', 'symbol']],
  ['Alerts & Status', ['alert', 'warning', 'error', 'info', 'help', 'question', 'exclamation', 'notification', 'flag-status', 'badge', 'status', 'check-circle', 'x-circle', 'ban', 'block', 'prohibited', 'success', 'fail', 'loading', 'spinner', 'progress']],
  ['Connectivity', ['wifi', 'bluetooth', 'signal', 'network', 'cloud', 'server', 'link', 'unlink', 'chain', 'nfc', 'cast', 'antenna', 'satellite', 'ethernet', 'connection', 'sync', 'rss', 'globe-net', 'plug-net', 'router-net']],
  ['Toggles & Controls', ['toggle', 'switch', 'slider', 'settings', 'gear', 'cog', 'control', 'adjust', 'tune', 'options', 'preferences', 'checkbox', 'radio', 'button', 'knob', 'dial', 'filter-control', 'menu-control', 'more', 'ellipsis', 'grip', 'handle']],
];

/** Classify a single icon name + tags into one category. */
export function classify(name, tags = []) {
  const hay = `${name} ${tags.join(' ')}`.toLowerCase().replace(/[_]/g, '-');
  for (const [cat, subs] of RULES) {
    for (const s of subs) {
      if (hay.includes(s)) return cat;
    }
  }
  return 'General';
}
