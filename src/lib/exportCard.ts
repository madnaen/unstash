import { formatNumber } from './analytics.ts';
import type { Locale, Theme, UnstashReport } from './types.ts';

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let drawn = 0;

  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      drawn += 1;
      if (drawn === maxLines) {
        ctx.fillText(`${line}...`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

export async function renderPosterCanvas(
  report: UnstashReport,
  locale: Locale,
  theme: Theme
): Promise<HTMLCanvasElement> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const palette =
    theme === 'dark'
      ? {
          bg: '#141311',
          card: '#1E1C19',
          ink: '#F3EFE6',
          ink2: '#B5AEA0',
          rule: '#36322C',
          accent: '#EE724A',
          heat: ['#25231E', '#1D3B26', '#2C623B', '#4A9859', '#7BC883'],
        }
      : {
          bg: '#F4F1EA',
          card: '#FBF9F4',
          ink: '#171614',
          ink2: '#524E46',
          rule: '#D6CFC2',
          accent: '#B93818',
          heat: ['#E9E3D7', '#B8CEB6', '#73A576', '#387846', '#194B27'],
        };

  // Base paper background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Outer editorial frame
  const pad = 56;
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Inner cotton sheet
  ctx.fillStyle = palette.card;
  ctx.fillRect(pad + 1, pad + 1, width - pad * 2 - 2, height - pad * 2 - 2);

  const left = pad + 56;
  const right = width - pad - 56;
  const contentW = right - left;

  // Masthead row
  ctx.fillStyle = palette.accent;
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(`UNSTASH  /  VOL. ${report.year}`, left, pad + 48);

  ctx.fillStyle = palette.ink2;
  ctx.textAlign = 'right';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText(`@${report.username}`, right, pad + 48);
  ctx.textAlign = 'left';

  // Rule
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, pad + 92);
  ctx.lineTo(right, pad + 92);
  ctx.stroke();

  // Avatar & identity
  const avatarY = pad + 126;
  const avatarSize = 96;
  const avatar = await loadImage(report.profile.avatarUrl);
  ctx.save();
  drawRoundedRect(ctx, left, avatarY, avatarSize, avatarSize, 10);
  ctx.clip();
  if (avatar) {
    ctx.drawImage(avatar, left, avatarY, avatarSize, avatarSize);
  } else {
    ctx.fillStyle = palette.ink;
    ctx.fillRect(left, avatarY, avatarSize, avatarSize);
    ctx.fillStyle = palette.card;
    ctx.font = '600 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(report.username.slice(0, 2).toUpperCase(), left + avatarSize / 2, avatarY + avatarSize / 2);
  }
  ctx.restore();
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, left, avatarY, avatarSize, avatarSize, 10);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.ink;
  ctx.font = '400 54px "Instrument Serif", Georgia, serif';
  ctx.fillText(report.profile.name || report.username, left + avatarSize + 28, avatarY + 2);

  ctx.fillStyle = palette.ink2;
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  const metaParts = [
    `github.com/${report.username}`,
    `${report.accountAgeYears} ${locale === 'id' ? 'thn' : 'yrs'}`,
  ];
  ctx.fillText(metaParts.join('  ·  '), left + avatarSize + 28, avatarY + 62);

  // Persona headline
  const personaY = avatarY + 132;
  ctx.fillStyle = palette.accent;
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText(locale === 'id' ? 'PERSONA TAHUN INI' : 'YEAR PERSONA', left, personaY);

  ctx.fillStyle = palette.ink;
  ctx.font = '400 84px "Instrument Serif", Georgia, serif';
  const personaTitle = locale === 'id' ? report.persona.titleId : report.persona.titleEn;
  const nextY = wrapText(ctx, personaTitle, left, personaY + 32, contentW, 86, 2);

  ctx.fillStyle = palette.ink2;
  ctx.font = '400 26px "Plus Jakarta Sans", sans-serif';
  wrapText(
    ctx,
    locale === 'id' ? report.persona.taglineId : report.persona.taglineEn,
    left,
    nextY + 8,
    contentW,
    36,
    2
  );

  // Stats ledger (2 x 2 grid)
  const gridY = 528;
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, gridY);
  ctx.lineTo(right, gridY);
  ctx.stroke();

  const stats: Array<{ label: string; value: string; accent?: boolean }> = [
    report.totalContributions !== null
      ? {
          label: locale === 'id' ? 'TOTAL KONTRIBUSI' : 'CONTRIBUTIONS',
          value: formatNumber(report.totalContributions, locale),
          accent: true,
        }
      : {
          label: locale === 'id' ? 'TOTAL STAR' : 'TOTAL STARS',
          value: formatNumber(report.collaboration.starsEarnedTotal, locale),
          accent: true,
        },
    report.streaks
      ? {
          label: locale === 'id' ? 'STREAK TERPANJANG' : 'LONGEST STREAK',
          value: `${formatNumber(report.streaks.longestStreak, locale)} ${locale === 'id' ? 'hr' : 'd'}`,
        }
      : {
          label: locale === 'id' ? 'REPO AKTIF' : 'ACTIVE REPOS',
          value: formatNumber(report.reposActiveInYear.length, locale),
        },
    {
      label: locale === 'id' ? 'REPO BARU' : 'NEW REPOS',
      value: formatNumber(report.reposCreatedInYear.length, locale),
    },
    {
      label: locale === 'id' ? 'PR & ISSUE' : 'PRs & ISSUES',
      value: formatNumber(report.collaboration.prsCreated + report.collaboration.issuesCreated, locale),
    },
  ];

  const colW = contentW / 2;
  const rowH = 148;
  stats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = left + col * colW + (col === 1 ? 28 : 0);
    const y = gridY + row * rowH + 26;

    ctx.fillStyle = palette.ink2;
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillText(stat.label, x, y);

    ctx.fillStyle = stat.accent ? palette.accent : palette.ink;
    ctx.font = '400 72px "Instrument Serif", Georgia, serif';
    ctx.fillText(stat.value, x, y + 30);
  });

  // Grid inner cross rules
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, gridY + rowH);
  ctx.lineTo(right, gridY + rowH);
  ctx.moveTo(left + colW, gridY);
  ctx.lineTo(left + colW, gridY + rowH * 2);
  ctx.moveTo(left, gridY + rowH * 2);
  ctx.lineTo(right, gridY + rowH * 2);
  ctx.stroke();

  // Language bar section
  const langY = gridY + rowH * 2 + 40;
  ctx.fillStyle = palette.ink2;
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(locale === 'id' ? 'BAHASA UTAMA' : 'TOP LANGUAGES', left, langY);

  const barY = langY + 34;
  const barH = 22;
  const totalPct = report.languages.reduce((acc, l) => acc + l.percent, 0) || 1;
  let barX = left;
  report.languages.slice(0, 6).forEach((lang) => {
    const segW = Math.max(8, (lang.percent / totalPct) * contentW);
    ctx.fillStyle = lang.color;
    ctx.fillRect(barX, barY, segW, barH);
    barX += segW;
  });

  // Language legend
  let legendX = left;
  let legendY = barY + 42;
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  report.languages.slice(0, 4).forEach((lang) => {
    const label = `${lang.name} ${Math.round(lang.percent)}%`;
    const itemW = ctx.measureText(label).width + 44;
    if (legendX + itemW > right) {
      legendX = left;
      legendY += 34;
    }
    ctx.fillStyle = lang.color;
    ctx.fillRect(legendX, legendY + 4, 14, 14);
    ctx.fillStyle = palette.ink;
    ctx.fillText(label, legendX + 24, legendY);
    legendX += itemW;
  });

  // Heatmap or top projects strip
  const stripY = 995;
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, stripY - 22);
  ctx.lineTo(right, stripY - 22);
  ctx.stroke();

  if (report.calendar.length > 0) {
    ctx.fillStyle = palette.ink2;
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillText(locale === 'id' ? `PETA KONTRIBUSI ${report.year}` : `${report.year} CONTRIBUTION MAP`, left, stripY);

    const weeks = Math.ceil(report.calendar.length / 7);
    const gap = 3;
    const cell = Math.floor((contentW - gap * (weeks - 1)) / weeks);
    const startHeatY = stripY + 38;

    report.calendar.forEach((day, idx) => {
      const col = Math.floor(idx / 7);
      const row = idx % 7;
      ctx.fillStyle = palette.heat[day.level];
      ctx.fillRect(left + col * (cell + gap), startHeatY + row * (cell + gap), cell, cell);
    });
  } else {
    ctx.fillStyle = palette.ink2;
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillText(locale === 'id' ? 'PROYEK TERATAS' : 'TOP REPOSITORIES', left, stripY);

    report.topRepos.slice(0, 3).forEach((repo, idx) => {
      const ry = stripY + 40 + idx * 46;
      ctx.fillStyle = palette.ink;
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(repo.name, left, ry);

      ctx.fillStyle = palette.ink2;
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      const starLabel = `${formatNumber(repo.stars, locale)} ${locale === 'id' ? 'star' : 'stars'}`;
      const rightLabel = repo.language ? `${repo.language}  ·  ${starLabel}` : starLabel;
      ctx.fillText(rightLabel, right, ry + 2);
      ctx.textAlign = 'left';
    });
  }

  // Footer
  const footerY = height - pad - 72;
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, footerY - 22);
  ctx.lineTo(right, footerY - 22);
  ctx.stroke();

  ctx.fillStyle = palette.ink;
  ctx.font = '400 28px "Instrument Serif", Georgia, serif';
  ctx.fillText('Unstash', left, footerY);

  ctx.fillStyle = palette.ink2;
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`git stash pop --year=${report.year}`, right, footerY + 6);
  ctx.textAlign = 'left';

  return canvas;
}

export async function downloadPosterPng(report: UnstashReport, locale: Locale, theme: Theme): Promise<void> {
  const canvas = await renderPosterCanvas(report, locale, theme);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Failed to encode PNG');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `unstash-${report.username}-${report.year}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
