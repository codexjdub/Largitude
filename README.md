# Largitude

A Firefox extension that shows images and videos full size when you rest the mouse on them, on any site.

**[Install Largitude from Firefox Add-ons](https://addons.mozilla.org/firefox/addon/largitude/)**. It needs Firefox 142 or later, on the desktop.

## How to use it

Rest the mouse on a thumbnail, a picture in a post, or a link to an image or video file. After a moment, the full-size version opens beside the pointer, fitted to the window. Move away, press Escape or click, and it closes. While it's open, the keys below save it, copy it, turn it, zoom in and move on to the next image.

## Features

### Opening

- **Grows out of the thumbnail** and shrinks back into it on closing. The thumbnail fills the popup until the full-size image has loaded, so you never look at an empty box or a half-loaded image.
- **Only when it's worth it**: the popup opens when it shows the image at least 20% bigger than the page does. Images already shown full size, and small icons and emoji, are left alone.
- **Reads how you move**: moving quickly across an image is passing over it, so nothing opens; once the mouse stops on one, the popup opens a little sooner than the whole wait.
- **Loads early**: the full-size image starts loading while you're still resting on the thumbnail, so it's often ready the moment the popup opens.
- **Forgiving edges**: slipping just off the edge of a thumbnail doesn't close the popup.
- **Carries over along a row**: once a popup is open, moving straight on to another image of about the same size changes the popup to it almost at once, without closing it. It opens on the side away from where you're heading, so it doesn't cover the thumbnails ahead, and the next thumbnail along starts loading before you reach it.
- **Size at a glance**: for a moment, a corner says how big the image is and how much bigger than the thumbnail. If the image is slow to load, the corner says it's loading first; a GIF plays as it arrives. A popup too small for these says them in the line underneath.
- **Transparent images** show a checkerboard through their transparent parts.

### What it shows

- **On any site**, the largest version the page offers: the image file a thumbnail links to, the biggest of the sizes the page lists, or the image itself. That includes images set as a CSS background, images inside web components, images that ignore the mouse under an overlay, and images in frames and above a page's own dialogs.
- **On sites it knows**, the original upload, rather than the smaller copy the page shows: Reddit, X, Bluesky, Imgur, Wikipedia, Amazon, IMDb, Pinterest, eBay and Flickr (at 1024 px, the largest it can find there). Also on any site whose images come from WordPress, Next.js, Cloudinary, imgix or Google (Blogger, Google Play, YouTube profile pictures).
- **Google Images**: the original image of each of the first 100 or so results, which Google's page lists; for results that load as you scroll, Google's larger thumbnail.
- **YouTube videos**: the video's largest still, for its thumbnails and for links to it, on other sites. On YouTube itself, thumbnails are left to YouTube's own preview.
- **Links to an Imgur image** (`imgur.com/…`): the image itself.
- **Long images**, such as comic strips and long screenshots, open wide enough to read instead of shrunk to the window's height. Moving the mouse down the thumbnail moves down the image, and a bar at the side shows where you are.

### Galleries and feeds

- **Galleries**: a Reddit gallery, an X post with several photos or a Bluesky post with several images opens as a gallery, with a counter and a dot for each image (up to 12) showing where you are. ← → and the mouse wheel move through it.
- **The page as a gallery**: past a gallery's ends, or from an image that isn't in one, ← → go on to the page's next or previous image of about the same size, scrolled into view if it's out of sight.
- **Feeds**: on X, Reddit and Bluesky, ← → go through the posts in turn, and past the last one they load more: X's photos and GIFs, Reddit's pictures, galleries and videos, and Bluesky's images. A post's gallery opens at its first image going on, and at its last coming back.
- **One step ahead**: the next image the way you're going loads in advance, so it shows sharp at once.
- **Steady**: after ← →, a small nudge of the mouse leaves the popup open; a real move of the mouse closes it.

### Videos

- **What plays**: links to video files, Imgur GIFVs, X GIFs, Giphy GIFs, small videos playing on a page, and Reddit's videos, with their sound.
- **Muted at first**, with a bar showing how far it has played, and an icon in the corner while the sound is off or the video is paused. One playing on the page goes on from where it is.
- **Plays like what it is**: a silent video loops, as a GIF does; one with sound plays once and stops at its end.
- **Skips and moves on**: ← → skip 5 seconds back or on. In a video's first or last 5 seconds, or once it has played to its end, they go to the previous or next image instead, so a clip shorter than that steps straight past.

### Saving and copying

- **Save** with S: Firefox saves the full-size image or video, with a proper file name even where the site's address gives a poor one (Reddit's videos and YouTube's stills, named after their size there, and Bluesky's images, whose address hides the file type). It says "Saving…" until the file is saved, then its name, or that it failed. For one you've already saved, it says so, and S again saves a copy. In a private window, the download stays private.
- **Open** it in a new tab with O.
- **Copy** the image with C, on https pages, where Firefox allows it, or its address with Shift+C, anywhere.

### Looking closer

- **Actual size** with Z: the image fills the window at its own size; move the mouse to look around it.
- **Turn** a quarter turn clockwise with R, and **flip** left to right with F, for an image or a video.
- **Details** with I: the file's name, size in pixels, type, file size and site, and a video's length.

### Out of the way

- The mouse goes right through the popup, and it stays inside the window.
- Scrolling the page closes it. Other boxes scrolling, such as a chat, leave it open.
- After you close it with Escape or a click, it stays closed until you move off the image and back.
- Its keys don't reach the page, so they can't close a dialog or set off the site's own shortcuts, and keys you type into a text box go to the text box; the line under the popup then says to click outside it.

### Motion

- The keys you press light up in the line under the popup, the next image slides in while the popup takes its shape, and when there's no image further on, the popup gives a little bump. S sends a small copy of the image flying to the top right of the window, where Firefox's Downloads button is.
- If your system is set to reduce motion, the popup opens, closes, turns, changes shape and moves through a gallery without moving, and nothing flies when you save.

## Keys and mouse

While the popup is open:

**Viewing**

| Key | What it does |
| --- | --- |
| ← → | Next or previous image: through a gallery, and past its ends on to the page's next one, or the next post in a feed |
| Z | Show the image at its actual size, filling the window; move the mouse to look around it, and press Z again to go back |
| R | Turn the image or video a quarter turn clockwise |
| F | Flip the image or video left to right |

**Saving**

| Key | What it does |
| --- | --- |
| S | Save the image or video; for one you've already saved, it says so, and S again saves a copy |
| O | Open it in a new tab |
| C | Copy the image (on https pages, where Firefox allows it); one still loading is copied once it has loaded |
| Shift+C | Copy the image's or video's address |

**Video**

| Key | What it does |
| --- | --- |
| M | Turn the sound on or off |
| Space | Pause or play |
| ← → | Go back or on 5 seconds; near the start or end, or once it has ended, go to the previous or next image (in a gallery, always) |

**The popup**

| Key | What it does |
| --- | --- |
| I | Show details over the popup: the file's name, size in pixels, type, size and site, and a video's length |
| ? | Show every key over the popup, and hide them again |
| Escape | Close it |

**The mouse**

| Action | What it does |
| --- | --- |
| Rest on an image | Open the popup |
| Move away, or click | Close it |
| Move straight on to the next image like it | Change the popup to that one |
| Turn the wheel | Move through a gallery: scrolling down shows the next image, and past the last one the wheel scrolls the page again |
| Move down a long image's thumbnail | Move down the image |
| Move, at actual size | Look around the image |

A line under the popup shows a few of the keys for what it shows, such as M and Space for a video. Once you know them, you can turn it off in the settings, and the popup gets that room too. The settings page lists every key as well.

## Settings

To turn Largitude off on a site, click its button in the toolbar while you're on that site: the button then shows "off" there and turns gray. Click it again to turn Largitude back on. Firefox puts the button in the Extensions menu (the puzzle piece) at first; pin it to the toolbar to see it.

For Largitude's settings, right-click its button and choose **Largitude settings**. They're also on its page in Firefox's **Add-ons and themes** (`about:addons`):

- **Sites to leave alone**: one per line, such as `example.com` or a page's address copied from the address bar. Largitude does nothing there, subdomains included. The toolbar button adds sites here and takes them off.
- **Wait before showing**: how long the mouse rests on an image before the popup opens. Short, Normal or Long. Once the mouse has stopped on the image, a little over half of it is enough.
- **Show keys under the popup**: the line of keys under each popup. On at first.
- **Reverse the mouse wheel in galleries**: scrolling down shows the previous image instead of the next.

Changes apply at once, on pages already open too. If you sync add-ons with Firefox Sync, your settings follow you to your other computers.

## Limits

- Videos a site streams can't be played: YouTube's (their stills show), X's videos (its GIFs work), Bluesky's videos, Reddit's on old.reddit.com, and most news sites' players.
- On sites it doesn't know, Largitude shows the largest version the page itself offers, which may be smaller than the original.
- An image in a small embedded frame has little room for a popup, since the popup stays inside the frame.

Coming next: more image hosts.

## Privacy and permissions

Largitude collects no data and sends nothing anywhere. It only loads the images and videos the page refers to, or larger versions of them at addresses worked out from those. Its settings, including the sites to leave alone, go to your other computers through Firefox Sync if you sync add-ons there; Firefox encrypts them so that only your devices can read them.

Firefox asks for two permissions when you install it:

- **Access your data for all websites**, to find the image under the mouse and show the popup on any page.
- **Download files and read and modify the browser's download history**, so that S can save the image or video the popup shows. Largitude only starts downloads and checks how its own ended; it doesn't look at the rest of your download history.

## Feedback

Report a problem or suggest an idea in [GitHub Issues](https://github.com/codexjdub/Largitude/issues).

## Development

How Largitude works, and how to work on it, is in [DEVELOPMENT.md](DEVELOPMENT.md).

## License

[MIT](LICENSE)
