// Test function prototype integrity across all common hooked surfaces
const methodsToTest = [
  // Canvas
  [HTMLCanvasElement.prototype, 'toDataURL'],
  [HTMLCanvasElement.prototype, 'toBlob'],
  [CanvasRenderingContext2D.prototype, 'getImageData'],
  [CanvasRenderingContext2D.prototype, 'isPointInPath'],
  [CanvasRenderingContext2D.prototype, 'measureText'],
  
  // Audio
  [window.AudioContext ? AudioContext.prototype : Object.prototype, 'createAnalyser'],
  [window.OfflineAudioContext ? OfflineAudioContext.prototype : Object.prototype, 'startRendering'],
  [window.AudioBuffer ? AudioBuffer.prototype : Object.prototype, 'getChannelData'],
  [window.AnalyserNode ? AnalyserNode.prototype : Object.prototype, 'getFloatFrequencyData'],

  // WebGL
  [window.WebGLRenderingContext ? WebGLRenderingContext.prototype : Object.prototype, 'getParameter'],
  [window.WebGLRenderingContext ? WebGLRenderingContext.prototype : Object.prototype, 'getExtension'],
  [window.WebGLRenderingContext ? WebGLRenderingContext.prototype : Object.prototype, 'getSupportedExtensions'],
  [window.WebGL2RenderingContext ? WebGL2RenderingContext.prototype : Object.prototype, 'getParameter'],

  // Navigator
  [Navigator.prototype, 'getBattery'],
  [Navigator.prototype, 'vibrate'],
  [Navigator.prototype, 'sendBeacon'],
  
  // RTC
  [window.RTCPeerConnection ? RTCPeerConnection.prototype : Object.prototype, 'createOffer'],
  [window.RTCPeerConnection ? RTCPeerConnection.prototype : Object.prototype, 'createDataChannel'],

  // Storage / Permissions / Media
  [window.Permissions ? Permissions.prototype : Object.prototype, 'query'],
  [window.MediaDevices ? MediaDevices.prototype : Object.prototype, 'enumerateDevices']
];

export function testAllMethods() {
  const results = {};
  for (const [proto, name] of methodsToTest) {
    if (!proto || !(name in proto)) continue;
    const desc = Object.getOwnPropertyDescriptor(proto, name);
    if (!desc) {
      results[name] = { missingDescriptor: true };
      continue;
    }

    const fn = desc.value || desc.get;
    if (typeof fn !== 'function') {
      results[name] = { notFunction: typeof fn };
      continue;
    }

    const fnInfo = {};
    fnInfo.name = fn.name;
    fnInfo.length = fn.length;
    fnInfo.hasPrototypeProp = 'prototype' in fn;
    fnInfo.hasOwnToString = Object.prototype.hasOwnProperty.call(fn, 'toString');

    // toString check
    try {
      fnInfo.toStringVal = Function.prototype.toString.call(fn);
      fnInfo.isNativeCodeStr = fnInfo.toStringVal.includes('[native code]');
    } catch (e) {
      fnInfo.toStringError = e.message;
    }

    // construct check
    try {
      new fn();
      fnInfo.constructResult = 'DID_CONSTRUCT';
    } catch (e) {
      fnInfo.constructError = `${e.name}: ${e.message}`;
    }

    // Proxy detection via Proxy.toString or revoker
    // Check property descriptors of the function itself
    fnInfo.ownProps = Object.getOwnPropertyNames(fn);

    results[name] = fnInfo;
  }
  return results;
}
