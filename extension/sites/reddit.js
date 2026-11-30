// Reddit: the original uploads behind its copies, its galleries, and its videos, as files with their sound.
(() => {
  // The files of a video that Reddit's player lists in its packaged-media-json, largest first: one at each size,
  // sound included, in two codecs (VP9 and H.264), Reddit's own order kept between those of a size. The same
  // player comes up on every move of the mouse over it, so the last list is kept.
  let last = { json: null, urls: [] };
  function filesOf(json) {
    if (json === last.json) return last.urls;
    let sources = [];
    try {
      sources = JSON.parse(json).playbackMp4s.permutations.map((permutation) => permutation.source);
    } catch (err) {
      // Not the list Reddit gives: no files.
    }
    const area = (source) => Number(source.dimensions.width) * Number(source.dimensions.height) || 0;
    const urls = sources
      .filter((source) => !!source && !!source.dimensions && /^https?:\/\//.test(source.url))
      .sort((a, b) => area(b) - area(a))
      .map((source) => source.url);
    last = { json, urls };
    return urls;
  }

  // A slide's picture, rather than the blurred copy of it that fills the space around it.
  function slideImage(li) {
    const images = li.getElementsByTagName('img');
    let fallback = null;
    for (let i = 0; i < images.length; i++) {
      if (images[i].classList.contains('media-lightbox-img')) return images[i];
      if (!fallback && !images[i].closest('.post-background-image-filter')) fallback = images[i];
    }
    return fallback;
  }

  // Where a post in the feed shows its picture, gallery or video.
  const MEDIA = 'div[slot="post-media-container"]';

  // What a post shows in `box`, its MEDIA: a video's player's own <video>, in its shadow root, or before it plays
  // its poster; the slide of a gallery in view; or a picture, rather than a blurred copy of it, a copy hidden
  // for Reddit's viewer, or a flair.
  function mediaOf(box, page) {
    const player = box.querySelector('shreddit-player, shreddit-player-2');
    if (player) return page.mediaInside(player, 8).find((node) => node.localName === 'video') || player.querySelector('img[slot="poster"]');
    const carousel = box.querySelector('gallery-carousel');
    if (carousel) {
      const left = carousel.getBoundingClientRect().left;
      const slides = Array.prototype.map.call(carousel.getElementsByTagName('li'), slideImage).filter(Boolean);
      const away = (img) => Math.abs(img.getBoundingClientRect().left - left);
      return slides.reduce((best, img) => (!best || away(img) < away(best) ? img : best), null);
    }
    const images = box.getElementsByTagName('img');
    for (let i = 0; i < images.length; i++) {
      if (!images[i].closest('.post-background-image-filter, .lightboxed-content, .flair-image')) return images[i];
    }
    return null;
  }

  addSite({
    name: 'Reddit',
    larger: [
      // Reddit shows copies at most 1080 px wide (preview.redd.it); the original upload is on i.redd.it, under the
      // copy's id. Newer copies put words from the post's title before the id: some-title-v0-<id>.png.
      [/^https?:\/\/preview\.redd\.it\/(?:[^?#]*-v\d+-)?([a-z0-9]+)\.(jpe?g|png|gif|webp)(?:[?#].*)?$/i, 'https://i.redd.it/$1.$2'],
    ],

    // A gallery: <gallery-carousel> holds every slide as an <li>, the ones not in view yet included.
    gallery(el, page) {
      const carousel = page.closestAcross(el, 'gallery-carousel');
      if (!carousel) return null;
      const slides = [];
      const items = carousel.getElementsByTagName('li');
      for (let i = 0; i < items.length; i++) {
        const img = slideImage(items[i]);
        if (img) slides.push({ li: items[i], img });
      }
      const index = slides.findIndex((slide) => slide.li.contains(el));
      if (slides.length < 2 || index < 0) return null;
      return { images: slides.map((slide) => slide.img), index };
    },

    // The posts of the feed, one image or video each, in order, for ← → to go on through from one post to the
    // next, and the feed to load more: what each post shows (mediaOf), or for the post `el` is in, `el`. Null
    // for anything but what a post shows, as a profile picture or the image of a comment.
    pageImages(el, page) {
      const own = page.closestAcross(el, MEDIA);
      if (!own) return null;
      return page
        .queryAll('shreddit-post ' + MEDIA)
        .map((box) => (box === own ? el : mediaOf(box, page)))
        .filter(Boolean);
    },

    // A video: <shreddit-player> (or <shreddit-player-2>) streams it, and lists files of it for sharing.
    video(el, page) {
      const player = page.closestAcross(el, 'shreddit-player, shreddit-player-2');
      const urls = player ? filesOf(player.getAttribute('packaged-media-json')) : [];
      return urls.length ? { urls, poster: player.getAttribute('poster') || '' } : null;
    },

    // A video's files are named after their size (m2-res_720p.mp4 on packaged-media.redd.it, DASH_720.mp4 on
    // v.redd.it), the same for every video, so a saved one is named after the video's id, which comes first in
    // the path.
    fileName(url) {
      const found = /^https?:\/\/(?:packaged-media|v)\.redd\.it\/([a-z0-9]+)\/[^?#]*\.(mp4|webm)(?:[?#]|$)/i.exec(url);
      return found ? found[1] + '.' + found[2].toLowerCase() : '';
    },
  });
})();
