import 'es6-shim';
import PropTypes from "prop-types";
import React, {useState, useEffect} from 'react';
import axiosWithRetry from '../../Http/modules/axiosWithRetry';
import {
  MapContainer,
  FeatureGroup,
  TileLayer,
  LayersControl,
  GeoJSON
} from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-markercluster';
import Translations from "../../Translations/components/Translations";
import BoundingBox from "../modules/boundingBox";
import {
  GeoTools
} from "../modules/geoTools";

const subs = ['a', 'b', 'c'];
const mapMinZoom = 1;
const mapMaxZoom = 18;
const { BaseLayer } = LayersControl;

const GeoViewer = (props) => {
  const {
    layers,
    zoomLevel,
    features,
    catalog,
    locale,
    mapHeight
  } = props

  const computedLayers = layers ? layers : []

  let computedFeatures = (features ? JSON.parse(features) : []) || [];
  if(computedFeatures.features) {
    computedFeatures = computedFeatures.features
  }
  computedFeatures = computedFeatures.flat()
      .filter(el => el != null);

  let computedMarkers = computedFeatures
      .filter(el => el.geometry.type === 'Point');
  let computedPolylines = computedFeatures
      .filter(el => el.geometry.type === 'LineString');
  let computedPolygons = computedFeatures
      .filter(el => el.geometry.type === 'Polygon');

  const computedMapHeight = mapHeight ? mapHeight : 300
  const computedMaxBBZoom = zoomLevel ? zoomLevel : 10

  const [mapElement, setMapElement] = useState()

  // Fit the map to its features once, the first time it is visible. While
  // the map is hidden, watch the element that hides it. When the map shows
  // up again, only update its size, which changes if the window is resized
  // while the map is hidden: the view of the user is kept.
  useEffect(() => {
    if (!mapElement) return;

    let fitted = false;
    let fitTimeout, resizeTimeout;
    const observer = new MutationObserver(checkMapVisibility);

    function checkMapVisibility(){
      const mapHideElement = isMapHidden();

      if (mapHideElement != null){
        // Map is invisible. Wait for the element that hides the map to
        // change. Observing an element twice does not add an observer.
        observer.observe(mapHideElement, { attributes : true, attributeFilter : ['style', 'class'] });
      } else if (!fitted){
        // Map is visible for the first time. Fix the map viewport.
        clearTimeout(fitTimeout);
        fitTimeout = setTimeout(fitMap, 500);
      } else {
        // Map is visible again. Fix its size, keeping its center and zoom.
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => mapElement.invalidateSize(), 500);
      }
    }

    function fitMap(){
      // The map may have been hidden again in the meantime: a hidden map
      // has no size and cannot be fitted. Wait for it to show up again.
      if (isMapHidden() != null) return checkMapVisibility();

      fitted = true;
      resetMapView();
    }

    checkMapVisibility();

    return () => {
      observer.disconnect();
      clearTimeout(fitTimeout);
      clearTimeout(resizeTimeout);
    };
  }, [mapElement])

  /**
   * Returns the element that makes the map hidden,
   * or if the map is shown, null.
   */
  function isMapHidden(){
    const mapDiv = mapElement._container;

    if (mapDiv && getComputedStyle(mapDiv).display !== 'none') {
      return _isAnyParentHidden(mapDiv);
    }

    return mapDiv;
  }

  function _isAnyParentHidden(el){
    if (el.tagName === 'BODY') return null;
    if (getComputedStyle(el.parentElement).display === 'none') return el.parentElement;

    return _isAnyParentHidden(el.parentElement);
  }

  function resetMapView() {
    const bboxVar = bbox();
    const w = bboxVar[1] - bboxVar[0], h = bboxVar[3] - bboxVar[2];
    if(mapElement) {
      mapElement.invalidateSize();
      mapElement.flyToBounds([
        [bboxVar[2] - 0.2*h, bboxVar[0] - 0.2*w],
        [bboxVar[3] + 0.2*h, bboxVar[1] + 0.2*w]
      ], { duration: 0.5, maxZoom: computedMaxBBZoom });
    }
  }

  function center(){
    const minmax = bbox();

    // bbox() is [xmin, xmax, ymin, ymax], x being the longitude, while
    // Leaflet expects [lat, lng].
    return [ (minmax[2] + minmax[3]) / 2, (minmax[0] + minmax[1]) / 2 ];
  }

  function bbox(){
    return BoundingBox.bbox(computedFeatures);
  }

  function _pointToLayer(feature, latlng){
    return GeoTools.featureToLayer(feature);
  }

  const _onEachFeature = (feature, layer) => {
    if(feature.properties.id) {
      layer.on({
        click: (event) => {
          let marker = event.target;

          if (marker._popup == null) {
            marker.bindPopup(
                Translations.messages['containers.map.loading']
            ).openPopup();

            loadPopupContent(marker, feature);
          }
        }
      });
    }
  };

  function loadPopupContent(marker, feature){
    const fid = feature.properties.id;
    let config = {
      retry: 3,
      retryDelay: 1000,
    };

    axiosWithRetry.get('/react/' + catalog + '/' + locale + '/items/' + fid + '.json', config)
      .then(res => {
        marker._popup.setContent(res.data.views.map_popup);
      })
      .catch(error => {
        marker._popup.setContent(
          Translations.messages['containers.map.loading_error']
        );
        console.error('Failed to load the map popup:', error);
      });
  }

  function renderLayer() {
    // Create map layers
    let layers;
    if (computedLayers.length === 1) {
      layers = <TileLayer
        subdomains={ subs }
        attribution={ computedLayers[0].attribution }
        url={ computedLayers[0].value }
      />
    } else if (computedLayers.length > 1) {
      layers = <LayersControl position="topright" collapsed={ true }>
        { computedLayers.map((layer, i) =>
          <BaseLayer key={ i } checked={ i === 0 } name={ layer.label }>
            <TileLayer
              subdomains={ subs }
              attribution={ layer.attribution }
              url={ layer.value }
            />
          </BaseLayer>
        )}
      </LayersControl>
    } else {
      layers = <TileLayer
        attribution='Map data &copy; <a href="http://openstreetmap.org">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        subdomains={ subs }
        attributionUrl='https://www.openstreetmap.org/copyright'
      />
    }

    return layers;
  }

  function renderMarkers() {
    // Create map markers
    return computedMarkers.map((feat, i) =>
      renderFeature(feat, {}, 'marker-' + i)
    );
  }

  function renderPolylines() {
    // Create map polylines
    return computedPolylines.map((feat, i) =>
      renderFeature(feat, style(feat.properties.polyline_color), 'polyline-' + i)
    );
  }

  function renderPolygons() {
    // Create map polygons
    return computedPolygons.map((feat, i) =>
      renderFeature(feat, style(feat.properties.polygon_color), 'polygon-' + i)
    );
  }

  function renderFeature(feature, style, i) {
    return <GeoJSON
        key={ i }
        data={ feature }
        pointToLayer={ _pointToLayer }
        onEachFeature={ _onEachFeature }
        style={ style }
    />
  }

  function style(color) {
    return {
      fillColor: color,
      weight: 2.5,
      opacity: 1,
      color: color,
      fillOpacity: 0.5
    }
  }

  return (
    <div className="geoViewer" style={{height: computedMapHeight}}>
      <MapContainer
          center={ center() }
          zoom={ 10 }
          zoomControl={ true }
          minZoom={ mapMinZoom }
          maxZoom={ mapMaxZoom }
          ref={ setMapElement }>
        { (computedFeatures.length === 0) &&
        <div className="messageBox">
          <div className="message">
            <i className="fa fa-info-circle"></i> { Translations.messages['advanced_searches.new.no_map_results'] }
          </div>
        </div> }
        { renderLayer() }
        <FeatureGroup>
          { renderPolylines() }
          { renderPolygons() }
        </FeatureGroup>
        <MarkerClusterGroup showCoverageOnHover={ true }>
          { renderMarkers() }
        </MarkerClusterGroup>
      </MapContainer>
    </div>
  );
}

GeoViewer.propTypes = {
  features: PropTypes.string.isRequired,
  layers: PropTypes.array,
  zoomLevel: PropTypes.number,
  mapHeight: PropTypes.number,
  catalog: PropTypes.string.isRequired,
  locale: PropTypes.string.isRequired
};

export default GeoViewer;
