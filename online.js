'use strict';
/* Fills the "Online now" panel and the account corner on the lobby and the YouTube page. */
function showOnline() {
  const list = document.getElementById('who'), count = document.getElementById('whoCount'), note = document.getElementById('whoNote');
  Site.onOnline((people, live) => {
    list.textContent = '';
    for (const p of people) {
      const li = document.createElement('li'), dot = document.createElement('i'), box = document.createElement('div'), name = document.createElement('b'), doing = document.createElement('small');
      dot.className = 'dot on'; name.textContent = p.name + (p.me ? ' (you)' : ''); doing.textContent = p.doing;
      box.append(name, doing); li.append(dot, box); list.append(li);
    }
    count.textContent = live ? people.length : '';
    note.hidden = live && people.length > 0;
    note.textContent = !Site.ok || (!live && !Site.user) ? 'Sign in to see who is online.' : live ? 'Nobody is online right now.' : 'Connecting…';
  });
}
