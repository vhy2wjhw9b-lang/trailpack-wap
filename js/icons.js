/* icons.js — 系统图标库（约40个，用 emoji 表示，方便直接渲染）*/
const Icons = (() => {
  const ICONS = [
    { key: 'tent',        label: '帐篷',   emoji: '⛺' },
    { key: 'backpack',    label: '背包',   emoji: '🎒' },
    { key: 'sleeping',    label: '睡袋',   emoji: '🛌' },
    { key: 'boot',        label: '鞋子',   emoji: '👟' },
    { key: 'jacket',      label: '衣物',   emoji: '🧥' },
    { key: 'food',        label: '食物',   emoji: '🍱' },
    { key: 'water',       label: '饮水',   emoji: '💧' },
    { key: 'stove',       label: '炉具',   emoji: '🔥' },
    { key: 'medical',     label: '医疗',   emoji: '🩺' },
    { key: 'camera',      label: '相机',   emoji: '📷' },
    { key: 'map',         label: '地图',   emoji: '🗺️' },
    { key: 'compass',     label: '指南针', emoji: '🧭' },
    { key: 'flashlight',  label: '照明',   emoji: '🔦' },
    { key: 'tools',       label: '工具',   emoji: '🔧' },
    { key: 'rope',        label: '绳索',   emoji: '🪢' },
    { key: 'phone',       label: '电子',   emoji: '📱' },
    { key: 'battery',     label: '电池',   emoji: '🔋' },
    { key: 'sunglasses',  label: '护具',   emoji: '🕶️' },
    { key: 'hat',         label: '帽子',   emoji: '🧢' },
    { key: 'gloves',      label: '手套',   emoji: '🧤' },
    { key: 'socks',       label: '袜子',   emoji: '🧦' },
    { key: 'rain',        label: '雨具',   emoji: '☂️' },
    { key: 'sunscreen',   label: '防晒',   emoji: '🧴' },
    { key: 'notebook',    label: '文具',   emoji: '📓' },
    { key: 'money',       label: '财物',   emoji: '💰' },
    { key: 'trekpole',    label: '登山杖', emoji: '🦯' },
    { key: 'helmet',      label: '头盔',   emoji: '⛑️' },
    { key: 'knife',       label: '刀具',   emoji: '🔪' },
    { key: 'binoculars',  label: '望远镜', emoji: '🔭' },
    { key: 'trash',       label: '环保',   emoji: '♻️' },
    { key: 'snow',        label: '雪具',   emoji: '⛷️' },
    { key: 'bicycle',     label: '骑行',   emoji: '🚴' },
    { key: 'signal',      label: '通信',   emoji: '📡' },
    { key: 'weight',      label: '重量',   emoji: '⚖️' },
    { key: 'star',        label: '其他',   emoji: '⭐' },
    { key: 'box',         label: '箱包',   emoji: '📦' },
    { key: 'plant',       label: '植物',   emoji: '🌿' },
    { key: 'sun',         label: '天气',   emoji: '☀️' },
    { key: 'mountain',    label: '山岳',   emoji: '🏔️' },
    { key: 'pin',         label: '标记',   emoji: '📍' },
  ];

  function getAll() { return ICONS; }

  function getEmoji(key) {
    const found = ICONS.find(i => i.key === key);
    return found ? found.emoji : '📦';
  }

  // 渲染图标选择网格到指定容器
  function renderPicker(container, selectedKey, onSelect) {
    container.innerHTML = '';
    ICONS.forEach(icon => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'icon-option' + (icon.key === selectedKey ? ' selected' : '');
      el.title = icon.label;
      el.textContent = icon.emoji;
      el.dataset.key = icon.key;
      el.addEventListener('click', () => {
        container.querySelectorAll('.icon-option').forEach(e => e.classList.remove('selected'));
        el.classList.add('selected');
        onSelect(icon.key);
      });
      container.appendChild(el);
    });
  }

  return { getAll, getEmoji, renderPicker };
})();
