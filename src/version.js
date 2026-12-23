const REPO = 'https://github.com/rifaterdemsahin/build-your-bot';

// version.json is written when the site is deployed (see Dockerfile), so it is missing locally.
export async function showVersion(node) {
  try {
    const res = await fetch('version.json');
    if (!res.ok) throw new Error('no version file');
    const { commit, deployedAt } = await res.json();
    if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('no commit');
    const when = document.createElement('time');
    when.dateTime = deployedAt;
    when.textContent = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/London' }).format(new Date(deployedAt));
    const link = document.createElement('a');
    link.href = `${REPO}/commit/${commit}`;
    link.textContent = commit.slice(0, 7);
    node.replaceChildren('🚀 Last deployed ', when, ' (UK time), from commit ', link);
  } catch {
    node.textContent = '🚧 Local copy, not deployed';
  }
}
