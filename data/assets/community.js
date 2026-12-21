(function () {
  'use strict';

  const monthFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Indian/Maldives', year: 'numeric', month: '2-digit',
  });
  const monthLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', year: 'numeric', month: 'long',
  });
  const monthSelect = document.getElementById('leaderboard-month');
  const list = document.getElementById('leaderboard-list');
  const message = document.getElementById('leaderboard-message');
  const photoMessage = document.getElementById('photo-message');

  function monthKey(date) {
    const parts = monthFormatter.formatToParts(date);
    return parts.find(p => p.type === 'year').value + '-' +
      parts.find(p => p.type === 'month').value;
  }

  function label(key) {
    return monthLabel.format(new Date(key + '-01T12:00:00Z'));
  }

  async function loadLeaderboard() {
    const response = await fetch('data/sightings.json');
    if (!response.ok) throw new Error('Sightings request failed: ' + response.status);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Invalid sightings data');
    const counts = new Map();
    const now = new Date();
    for (const row of rows) {
      const name = typeof row.observer === 'string' ? row.observer.trim().replace(/\s+/g, ' ') : '';
      if (!name || /^(anonymous|reefscapers|community observer)$/i.test(name)) continue;
      const date = new Date(row.date);
      if (!row.date || isNaN(date.getTime()) || date > now) continue;
      const month = monthKey(date);
      if (!counts.has(month)) counts.set(month, new Map());
      const observers = counts.get(month);
      const key = name.toLocaleLowerCase('en');
      const existing = observers.get(key);
      if (existing) existing.count++;
      else observers.set(key, { name, count: 1 });
    }

    const currentMonth = monthKey(now);
    const months = [...new Set([currentMonth, ...counts.keys()])].sort().reverse();
    months.forEach(month => monthSelect.add(new Option(label(month), month)));
    monthSelect.value = currentMonth;
    monthSelect.disabled = false;

    function render() {
      list.replaceChildren();
      const observers = counts.get(monthSelect.value);
      const ranked = observers ? [...observers.values()].sort((a, b) =>
        b.count - a.count || a.name.localeCompare(b.name)) : [];
      message.textContent = ranked.length ? '' : 'No eligible verified sightings for this month yet.';
      ranked.forEach((entry, index) => {
        const row = document.createElement('li');
        row.className = 'flex items-center gap-4 py-4';
        const rank = document.createElement('span');
        rank.className = 'w-8 shrink-0 text-lg font-semibold text-[#0ea5e9]';
        rank.textContent = String(index > 0 && entry.count === ranked[index - 1].count
          ? Number(list.lastElementChild.firstElementChild.textContent) : index + 1);
        const name = document.createElement('span');
        name.className = 'flex-1 font-medium text-[#0b1f33]';
        name.textContent = entry.name;
        const total = document.createElement('span');
        total.className = 'text-sm text-[#5b6b7d]';
        total.textContent = entry.count + (entry.count === 1 ? ' sighting' : ' sightings');
        row.append(rank, name, total);
        list.appendChild(row);
      });
    }
    monthSelect.addEventListener('change', render);
    render();
  }

  async function loadPhoto() {
    const response = await fetch('data/community-photo.json');
    if (!response.ok) throw new Error('Photo request failed: ' + response.status);
    const photo = await response.json();
    if (!photo.image || photo.month !== monthKey(new Date())) {
      photoMessage.textContent = 'This month’s photo has not been selected yet.';
      return;
    }
    const imageURL = new URL(photo.image, location.href);
    if (imageURL.protocol !== 'https:' && imageURL.origin !== location.origin) {
      throw new Error('Photo URL must be HTTPS or a local site image');
    }
    const image = document.getElementById('featured-image');
    image.alt = photo.alt || 'Community photo of a cetacean sighting';
    image.onerror = function () {
      document.getElementById('featured-photo').hidden = true;
      photoMessage.textContent = 'The selected photo could not be loaded.';
    };
    image.src = imageURL.href;
    document.getElementById('featured-caption').textContent = photo.caption || label(photo.month);
    document.getElementById('featured-credit').textContent = photo.credit ? 'Photo: ' + photo.credit : '';
    document.getElementById('featured-photo').hidden = false;
    photoMessage.textContent = '';
  }

  loadLeaderboard().catch(err => {
    console.error('Could not load community leaderboard:', err);
    message.textContent = 'Sightings are unavailable right now. Please try again later.';
  });
  loadPhoto().catch(err => {
    console.error('Could not load community photo:', err);
    photoMessage.textContent = 'The photo is unavailable right now. Please try again later.';
  });
})();
