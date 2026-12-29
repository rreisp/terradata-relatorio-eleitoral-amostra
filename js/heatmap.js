/*
 * Camada de mapa de calor (heatmap) do relatório eleitoral.
 *
 * A google.maps.visualization.HeatmapLayer foi descontinuada pelo Google
 * (maio/2025) e removida em maio/2026. Como substituta, o Google indica a
 * HeatmapLayer do deck.gl:
 * https://developers.google.com/maps/deprecations#heatmap_layer
 *
 * Este arquivo mantém a mesma interface usada pelo relatório
 * (setMap/getMap/get/set), para que os controles existentes continuem
 * funcionando sem alterações.
 */
(function (global) {
  'use strict';

  var DEFAULT_RADIUS_PIXELS = 30;
  var DEFAULT_OPACITY = 0.6;
  // Threshold muito baixo: evita que focos isolados (baixa concentração)
  // percam opacidade e desapareçam quando há focos muito mais densos na tela.
  var LOW_CONCENTRATION_THRESHOLD = 0.001;

  // Converte cores no formato CSS (usado pela API antiga) para o formato do
  // colorRange do deck.gl: [r, g, b, a], com canais entre 0 e 255.
  function cssColorToRgba(color) {
    if (Array.isArray(color)) {
      return color;
    }

    var match = /^rgba?\(([^)]+)\)$/.exec(String(color).replace(/\s+/g, ''));
    if (!match) {
      return null;
    }

    var parts = match[1].split(',').map(function (part) {
      return parseFloat(part);
    });
    var alpha = parts.length > 3 ? Math.round(parts[3] * 255) : 255;

    return [parts[0], parts[1], parts[2], alpha];
  }

  function convertGradient(gradient) {
    if (!gradient) {
      return null;
    }

    return gradient.map(cssColorToRgba).filter(Boolean);
  }

  function convertPoints(points) {
    return points.map(function (point) {
      return [point.lng(), point.lat()];
    });
  }

  function DeckHeatmap(group, index, points) {
    this.group = group;
    this.id = 'heatmap-' + index;
    this.data = convertPoints(points);
    this.visible = false;
    this.map = null;
    this.options = { radius: DEFAULT_RADIUS_PIXELS };
  }

  DeckHeatmap.prototype.get = function (name) {
    return this.options[name];
  };

  DeckHeatmap.prototype.set = function (name, value) {
    this.options[name] = name === 'gradient' ? convertGradient(value) : value;
    if (this.visible) {
      this.group.refresh();
    }
  };

  DeckHeatmap.prototype.getMap = function () {
    return this.visible ? this.map : null;
  };

  DeckHeatmap.prototype.setMap = function (map) {
    this.map = map;

    var visible = !!map;
    if (this.visible !== visible) {
      this.visible = visible;
      this.group.refresh();
    }
  };

  DeckHeatmap.prototype.buildLayer = function () {
    var props = {
      id: this.id,
      data: this.data,
      getPosition: function (position) { return position; },
      aggregation: 'SUM',
      threshold: LOW_CONCENTRATION_THRESHOLD,
      radiusPixels: this.options.radius == null ? DEFAULT_RADIUS_PIXELS : this.options.radius,
      opacity: this.options.opacity == null ? DEFAULT_OPACITY : this.options.opacity
    };

    if (this.options.gradient) {
      props.colorRange = this.options.gradient;
    }

    return new global.deck.HeatmapLayer(props);
  };

  function DeckHeatmapSet(pointsByElection) {
    this.layers = [];
    this.overlay = new global.deck.GoogleMapsOverlay({ layers: [] });

    for (var i = 0; i < pointsByElection.length; i++) {
      this.layers.push(new DeckHeatmap(this, i, pointsByElection[i]));
    }
  }

  DeckHeatmapSet.prototype.attach = function (map) {
    this.overlay.setMap(map);
  };

  DeckHeatmapSet.prototype.refresh = function () {
    var layers = [];

    for (var i = 0; i < this.layers.length; i++) {
      if (this.layers[i].visible) {
        layers.push(this.layers[i].buildLayer());
      }
    }

    this.overlay.setProps({ layers: layers });
  };

  global.DeckHeatmapSet = DeckHeatmapSet;
})(window);
