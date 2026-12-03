/**
 * Meridian Lightweight Storefront Runtime (< 6KB unminified, zero framework overhead)
 * Hydrates Shopify Online Store 2.0 App Embeds, Collection Facet Grids, and PDP Recommendations
 * via the Shopify App Proxy (`/apps/discovery/*`).
 */
(function () {
  'use strict';

  function sendTelemetry(proxyBase, payload) {
    var url = proxyBase + '/telemetry';
    var body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      var blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
    } else {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
        keepalive: true,
      }).catch(function () {});
    }
  }

  function initInstantSearch() {
    var embedEl = document.getElementById('meridian-instant-search-embed');
    if (!embedEl) return;
    var proxyBase = embedEl.getAttribute('data-proxy-base') || '/apps/discovery';

    var nativeInputs = document.querySelectorAll('input[name="q"], input[type="search"]');
    nativeInputs.forEach(function (input) {
      var timer = null;
      input.addEventListener('input', function (e) {
        var val = e.target.value || '';
        clearTimeout(timer);
        timer = setTimeout(function () {
          if (val.trim().length < 2) return;
          fetch(proxyBase + '/predictive-search?q=' + encodeURIComponent(val))
            .then(function (r) { return r.json(); })
            .then(function (data) {
              if (data.redirectUrl && val.toLowerCase() === val.trim().toLowerCase()) {
                input.setAttribute('data-meridian-redirect', data.redirectUrl);
              } else {
                input.removeAttribute('data-meridian-redirect');
              }
            })
            .catch(function () {});
        }, 120);
      });

      var parentForm = input.closest('form');
      if (parentForm) {
        parentForm.addEventListener('submit', function (ev) {
          var redirectTarget = input.getAttribute('data-meridian-redirect');
          if (redirectTarget) {
            ev.preventDefault();
            window.location.assign(redirectTarget);
          } else {
            sendTelemetry(proxyBase, {
              type: 'search_query',
              query: input.value,
              resultCount: 1,
            });
          }
        });
      }
    });
  }

  function initRecommendations() {
    var recBlocks = document.querySelectorAll('[data-meridian-product-handle]');
    recBlocks.forEach(function (block) {
      var handle = block.getAttribute('data-meridian-product-handle');
      var proxyBase = block.getAttribute('data-proxy-base') || '/apps/discovery';
      var compSlot = block.querySelector('[data-meridian-complementary-slot]');
      var relSlot = block.querySelector('[data-meridian-related-slot]');
      if (!handle) return;

      fetch(proxyBase + '/recommendations/' + encodeURIComponent(handle))
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (compSlot && data.complementary && data.complementary.length > 0) {
            compSlot.innerHTML = data.complementary
              .map(function (item) {
                return (
                  '<a href="/products/' +
                  item.product.handle +
                  '" class="meridian-rec-card" data-prod-id="' +
                  item.product.id +
                  '">' +
                  '<strong>' +
                  item.product.title +
                  '</strong>' +
                  '</a>'
                );
              })
              .join('');
          }
          if (relSlot && data.related && data.related.length > 0) {
            relSlot.innerHTML = data.related
              .map(function (item) {
                return (
                  '<a href="/products/' +
                  item.product.handle +
                  '" class="meridian-rec-card" data-prod-id="' +
                  item.product.id +
                  '">' +
                  '<span>' +
                  item.product.title +
                  '</span>' +
                  '</a>'
                );
              })
              .join('');
          }
        })
        .catch(function () {});
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initInstantSearch();
      initRecommendations();
    });
  } else {
    initInstantSearch();
    initRecommendations();
  }
})();
