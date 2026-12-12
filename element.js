// Florida Harley Rides custom element for Wix.
// It shows the ride guide in a frame and keeps the frame exactly as tall as the guide, so the page below it moves up and down with the content.
// Tag name: florida-harley-rides
(function () {
  var here = document.currentScript && document.currentScript.src;
  var DEFAULT_SRC = here ? here.replace(/[^/]*$/, '') : 'https://bradlyk.github.io/florida-harley-rides/';

  class FloridaHarleyRides extends HTMLElement {
    connectedCallback() {
      if (this.frame) return;
      this.style.display = 'block';
      this.style.width = '100%';
      var frame = (this.frame = document.createElement('iframe'));
      // Ask for a fresh copy of the guide every couple of minutes so new edits show up without a hard refresh.
      var base = this.getAttribute('src') || DEFAULT_SRC;
      frame.src = base + (base.indexOf('?') < 0 ? '?' : '&') + 'v=' + Math.floor(Date.now() / 120000);
      frame.title = 'Florida Harley Rides';
      frame.setAttribute('scrolling', 'no');
      frame.setAttribute('allow', 'web-share; clipboard-write');
      frame.style.cssText = 'display:block;width:100%;height:900px;border:0;overflow:hidden';
      this.appendChild(frame);

      var self = this;
      this.onMessage = function (event) {
        if (event.source !== frame.contentWindow || !event.data) return;
        var height = Number(event.data.fhrHeight);
        if (height > 0 && height < 100000) {
          frame.style.height = height + 'px';
          self.style.height = height + 'px';
          self.style.minHeight = height + 'px';
          // Wix keeps the editor's box height as a minimum on the wrappers; release it so the page can shrink.
          var node = self.parentElement;
          while (node && node !== document.body) {
            if ((parseFloat(getComputedStyle(node).minHeight) || 0) > height) node.style.minHeight = '0px';
            if (node.tagName === 'SECTION') break;
            node = node.parentElement;
          }
        }
        // A new page opened inside the guide: if the reader has scrolled past the top of the guide, bring the top back into view.
        if (event.data.fhrTop && self.getBoundingClientRect().top < 0) {
          var offset = Number(self.getAttribute('top-offset')) || 0;
          window.scrollTo(0, self.getBoundingClientRect().top + window.pageYOffset - offset);
        }
      };
      window.addEventListener('message', this.onMessage);
    }
    disconnectedCallback() {
      window.removeEventListener('message', this.onMessage);
    }
  }
  if (!customElements.get('florida-harley-rides')) customElements.define('florida-harley-rides', FloridaHarleyRides);
})();
