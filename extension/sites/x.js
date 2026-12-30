// X: its GIFs as the videos they are, its photos, profile pictures and banners at their largest, and the photos
// of a post.
(() => {
  const PHOTO = /\/status\/\d+\/photo\/\d+$/;
  const GIF = /^https?:\/\/video\.twimg\.com\/tweet_video\//;

  // Photos and video stills at the size `name`. Older addresses carry the format in the path: <id>.jpg, or
  // <id>.jpg:large; newer ones give it in format=, and name= picks the size: small, medium, large, orig, ….
  const sized = (name) => [
    [
      /^(https?:\/\/pbs\.twimg\.com\/(?:media|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\/[^?#]+?)\.(jpe?g|png|webp)(?::\w+)?(?:[?#].*)?$/i,
      (match, path, format) => path + '?format=' + format.toLowerCase() + '&name=' + name,
    ],
    [
      /^https?:\/\/pbs\.twimg\.com\/(?:media|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\/[^?#.]+(?:[?#].*)?$/,
      (address) => {
        const url = new URL(address);
        if (url.searchParams.get('name') === 'orig') return address;
        url.searchParams.set('name', name);
        return url.href;
      },
    ],
  ];

  addSite({
    name: 'X',
    larger: [
      // A GIF is an MP4 on video.twimg.com, named after its still. The still, at its largest, stays as the fallback.
      [/^https?:\/\/pbs\.twimg\.com\/tweet_video_thumb\/([\w-]+)(?:\.\w+)?(?:[?#].*)?$/, 'https://video.twimg.com/tweet_video/$1.mp4'],
      // X has the original only in the format it was uploaded in, which the page's copy may not be; 4096x4096, as
      // large up to that, it has in every format.
      ...sized('orig'),
      ...sized('4096x4096'),
      // Profile pictures are cut down from the original, named with _normal, _bigger, _400x400 and the like.
      [/^(https?:\/\/pbs\.twimg\.com\/profile_images\/[^?#]+?)_(?:normal|bigger|mini|reasonably_small|\d+x\d+)(\.\w+)(?:[?#].*)?$/, '$1$2'],
      // Profile banners: the last part of the path is the size; 1500x500 is the largest.
      [/^(https?:\/\/pbs\.twimg\.com\/profile_banners\/\d+\/\d+)\/\d+x\d+(?:[?#].*)?$/, '$1/1500x500'],
    ],

    // The photos of a post, in order: each is a link to …/status/<post>/photo/<number> in the post's <article>.
    // A quoted post's photos have another post's number, so they're left out.
    gallery(el, page) {
      const link = page.closestLink(el);
      const match = link && /\/status\/(\d+)\/photo\/(\d+)$/.exec(link.pathname);
      const post = match && page.closestAcross(link, 'article');
      if (!post) return null;
      const photos = [];
      const links = post.querySelectorAll('a[href*="/status/' + match[1] + '/photo/"]');
      for (let i = 0; i < links.length; i++) {
        const number = /\/photo\/(\d+)$/.exec(links[i].pathname);
        const img = links[i].querySelector('img');
        if (!number || !img || photos.some((photo) => photo.number === Number(number[1]))) continue;
        photos.push({ number: Number(number[1]), img });
      }
      photos.sort((a, b) => a.number - b.number);
      const index = photos.findIndex((photo) => photo.number === Number(match[2]));
      if (photos.length < 2 || index < 0) return null;
      return { images: photos.map((photo) => photo.img), index };
    },

    // The photos and GIFs of the posts on the page, in order, for ← → to go on through from one post to the next:
    // photos as for the gallery, a quoted post's too, and GIFs as the <video> playing a tweet_video file. Profile
    // pictures, emoji and link cards aren't among them. Null for anything else.
    pageImages(el, page) {
      const isPhoto = (node) => {
        const link = node.localName === 'img' && page.closestLink(node);
        return !!link && PHOTO.test(link.pathname) && !!page.closestAcross(link, 'article');
      };
      const isGif = (node) => node.localName === 'video' && GIF.test(node.currentSrc || node.src || '') && !!page.closestAcross(node, 'article');
      if (!isPhoto(el) && !isGif(el)) return null;
      return page.queryAll('article a[href*="/photo/"] img, article video').filter((node) => isPhoto(node) || isGif(node));
    },
  });
})();
