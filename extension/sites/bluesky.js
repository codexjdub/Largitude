// Bluesky: images and profile pictures as uploaded, the images of a post, and those of the posts on the page.
(() => {
  // A post is a feedItem-by-… or postThreadItem-by-… (data-testid, which Bluesky's own tests use), and each of
  // its images is a button that opens Bluesky's viewer. A quoted post inside it is a link (role="link") of its
  // own; a link card's image is inside a link, not a button, and so is a profile picture.
  const POST = '[data-testid^="feedItem-by-"], [data-testid^="postThreadItem-by-"]';
  const postOf = (img) => img.closest(POST + ', [role="link"]');
  const isPostImage = (node) => {
    const holder = node.localName === 'img' && node.closest(POST) && node.closest('a, button');
    return !!holder && holder.localName === 'button';
  };

  addSite({
    name: 'Bluesky',
    larger: [
      // Posts show their images as feed_thumbnail, at most 1000 px; feed_fullsize is the image as posted.
      [/^(https?:\/\/cdn\.bsky\.app\/img\/)feed_thumbnail\//, '$1feed_fullsize/'],
      // Profile pictures: avatar_thumbnail is 128 px, avatar 1000 px.
      [/^(https?:\/\/cdn\.bsky\.app\/img\/)avatar_thumbnail\//, '$1avatar/'],
    ],

    // The images of a post, in order: a quoted post's are its own gallery.
    gallery(el) {
      if (!isPostImage(el)) return null;
      const post = postOf(el);
      const images = Array.prototype.filter.call(post.getElementsByTagName('img'), (img) => isPostImage(img) && postOf(img) === post);
      const index = images.indexOf(el);
      if (images.length < 2 || index < 0) return null;
      return { images, index };
    },

    // The images of the posts on the page, in order, for ← → to go on through from one post to the next, and the
    // feed to load more: a quoted post's too. Null for anything else, as a profile picture.
    pageImages(el, page) {
      if (!isPostImage(el)) return null;
      return page.queryAll('[data-testid^="feedItem-by-"] button img, [data-testid^="postThreadItem-by-"] button img').filter(isPostImage);
    },

    // An image's address ends in its id and its type after an @ (…/bafkrei…@jpeg), which no file name takes as its
    // type: saved as bafkrei….jpg.
    fileName(url) {
      const found = /^https?:\/\/cdn\.bsky\.app\/img\/[\w-]+\/plain\/[^/?#]+\/(\w+)@(jpe?g|png|gif|webp)(?:[?#]|$)/i.exec(url);
      if (!found) return '';
      const type = found[2].toLowerCase();
      return found[1] + '.' + (type === 'jpeg' ? 'jpg' : type);
    },
  });
})();
