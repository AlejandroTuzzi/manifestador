// Catálogo de modelos y sus restricciones.
// Cada entrada define qué tolera el modelo: proporciones, resoluciones y
// cantidad de imágenes de referencia. El frontend se adapta a esto.

import { SIRAY_IMAGE_MODELS, SIRAY_VIDEO_MODELS } from './siray-models.js';
import { NEZHAGATE_VIDEO_MODELS } from './nezhagate.js';
import { WAVESPEED_VIDEO_MODELS } from './wavespeed-magi.js';

export const IMAGE_MODELS = [
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    provider: 'gemini',
    apiModel: 'gemini-3-pro-image',
    keyName: 'gemini',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    resolutions: ['1K', '2K', '4K'],
    maxRefs: 14,
    minRefs: 0,
    notes: 'Gemini 3 Pro Image. Producción profesional, razonamiento avanzado, texto preciso y hasta 4K.'
  },
  {
    id: 'nano-banana-2-1',
    name: 'Nano Banana 2.1',
    provider: 'gemini',
    apiModel: 'gemini-nano-banana-2.1',
    // Google documents this model only through the Interactions API.
    geminiApi: 'interactions',
    keyName: 'gemini',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'],
    resolutions: ['1K', '2K', '4K'],
    maxRefs: 14,
    minRefs: 0,
    notes: ''
  },
  {
    id: 'nano-banana-2',
    name: 'Nano Banana 2',
    provider: 'gemini',
    apiModel: 'gemini-3.1-flash-image',
    keyName: 'gemini',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    resolutions: ['1K', '2K', '4K'],
    maxRefs: 14,
    minRefs: 0,
    deprecated: true,
    notes: ''
  },
  {
    id: 'nano-banana-2-lite',
    name: 'Nano Banana 2 Lite',
    provider: 'gemini',
    apiModel: 'gemini-3.1-flash-lite-image',
    keyName: 'gemini',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    resolutions: ['1K'],
    maxRefs: 14,
    minRefs: 0,
    notes: 'El más barato y rápido de la familia. Solo 1K.'
  },
  ...['2.6', '2.5'].flatMap(version => ['sunburst', 'flare'].map(variant => ({
    id: `gpt-image-${version}-${variant}`, name: `GPT Image ${version} ${variant === 'sunburst' ? 'Sunburst' : 'Flare'}`,
    provider: 'openai', apiModel: `gpt-image-${version}-${variant}`, keyName: 'openai',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    resolutions: ['1K', '2K', '4K'], maxRefs: 16, minRefs: 0, notes: '',
    openaiExtended: true, openaiLatest: version === '2.6'
  }))),
  {
    id: 'gpt-image-2',
    name: 'GPT Image 2',
    provider: 'openai',
    apiModel: 'gpt-image-2',
    keyName: 'openai',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    resolutions: ['1K', '2K', '4K'],
    maxRefs: 16,
    minRefs: 0,
    notes: 'OpenAI. Fotorrealismo y texto en imagen impecables; hasta 16 referencias. 1K usa calidad media (barata); 2K y 4K calidad alta (caras). El área máxima es ~8 MP: en 1:1 el "4K" real es 2880×2880.'
  },
  {
    id: 'seedream-5-5',
    name: 'Seedream 5.5',
    provider: 'seedream',
    apiModel: 'dola-seedream-5-5-261028',
    keyName: 'ark',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    resolutions: ['1K', '1.5K', '2K'],
    pixelArea: { min: 921600, max: 8294400 },
    backgrounds: ['auto', 'transparent', 'opaque'],
    maxRefs: 10,
    minRefs: 0,
    notes: ''
  },
  {
    id: 'seedream-5-pro',
    name: 'Seedream 5.0 Pro',
    provider: 'seedream',
    apiModel: 'dola-seedream-5-0-pro-260628',
    configModelKey: 'seedreamProModelId',
    nativeResolutionLevels: true,
    keyName: 'ark',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'],
    resolutions: ['1K', '2K'],
    maxRefs: 10,
    minRefs: 0,
    notes: 'ByteDance vía BytePlus ModelArk. Modelo principal de alta precisión: generación, edición localizada y fusión de hasta 10 referencias.'
  },
  {
    id: 'seedream-5-lite',
    name: 'Seedream 5.0 Flash',
    provider: 'seedream',
    apiModel: 'dola-seedream-5-0-flash-260915',
    configModelKey: 'seedreamModelId',
    keyName: 'ark',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'],
    resolutions: ['1K', '1.5K', '2K'],
    pixelArea: { min: 921600, max: 4624220 },
    backgrounds: ['opaque', 'transparent'],
    maxRefs: 10,
    minRefs: 0,
    notes: ''
  },
  {
    id: 'qwen-image-3.0-pro',
    name: 'Qwen Image 3.0 Pro',
    provider: 'qwen',
    apiModel: 'qwen-image-3.0-pro',
    keyName: 'qwen',
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:8', '8:1'],
    resolutions: ['1K', '2K'],
    maxRefs: 3,
    minRefs: 0,
    maxBatch: 6,
    nativeBatch: true,
    notes: 'Alibaba Model Studio. Generación y edición con hasta 3 referencias; texto preciso y composiciones complejas. Hasta 2K por área de píxeles.'
  },
  ...['', '-highspeed'].map(suffix => ({
    id: `minimax-h3-image${suffix}`,
    name: `MiniMax H3-Image${suffix ? ' Highspeed' : ''}`,
    provider: 'minimax',
    apiModel: `MiniMax-H3-Image${suffix ? '-Highspeed' : ''}`,
    keyName: 'minimax',
    // MiniMax accepts any proportion from 1:3 to 3:1; "auto" lets the prompt enhancer choose.
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:3', '3:1', 'auto'],
    resolutions: ['1K', '2K', '4K'],
    maxRefs: 16,
    minRefs: 0,
    maxBatch: 10,
    nativeBatch: true,
    notes: suffix
      ? 'MiniMax. La misma calidad y opciones que H3-Image, unas 3 a 4 veces más rápido y cerca del doble de precio.'
      : 'MiniMax. Generación y edición con hasta 16 referencias y 10 resultados por solicitud, hasta 4K. Sin semilla, prompt negativo ni máscaras.'
  }))
];

IMAGE_MODELS.push(...SIRAY_IMAGE_MODELS);

export const VIDEO_MODELS = [
  // HappyWan: same Model Studio API as Wan 3.0, plus edit and extend and 45 s clips.
  ...['prime', 'standard'].map(variant => ({
    id: variant === 'prime' ? 'happywan-prime' : 'happywan',
    name: variant === 'prime' ? 'HappyWan Prime' : 'HappyWan',
    provider: 'wan', happywan: true, apiModel: variant === 'prime' ? 'happywan-prime' : 'happywan', keyName: 'qwen',
    endpointKey: 'happywan',
    aspectRatios: ['9:16', '16:9', '21:9', '4:3', '3:4', '1:1', 'adaptive'],
    resolutions: ['480P', '720P', '1080P'], durations: [...Array.from({ length: 44 }, (_, i) => i + 2), -1],
    // The full range is valid; the chips offer the useful steps and keep any other restored value.
    durationChips: [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, -1], defaultDuration: 5,
    modes: ['reference', 'first', 'frames', 'edit', 'extend'], multimediaModes: ['reference', 'edit', 'extend'],
    maxRefs: 70, minRefs: 0, refLimits: { reference: 70, first: 1, frames: 2, edit: 70, extend: 1 },
    mediaLimits: { image: 50, video: 10, audio: 10, total: 70 },
    supportsMultimediaReferences: true, audio: true, returnsLastFrame: true, notes: ''
  })),
  ...['prime', 'standard'].map(variant => ({
    id: variant === 'prime' ? 'wan-3-prime' : 'wan-3',
    name: variant === 'prime' ? 'Wan 3.0 Prime' : 'Wan 3.0',
    provider: 'wan', apiModel: variant === 'prime' ? 'wan3.0-video-prime' : 'wan3.0-video', keyName: 'qwen',
    aspectRatios: ['16:9', '9:16', '21:9', '4:3', '3:4', '1:1', 'adaptive'],
    resolutions: ['480P', '720P', '1080P'], durations: [...Array.from({ length: 29 }, (_, i) => i + 2), -1],
    maxRefs: 20, minRefs: 0, refLimits: { reference: 20, frames: 2, first: 1 },
    mediaLimits: { image: 10, video: 5, audio: 5, total: 20 },
    supportsMultimediaReferences: true, audio: true, notes: ''
  })),
  {
    id: 'seedance-2-5',
    name: 'Seedance 2.5',
    provider: 'seedance',
    apiModel: 'dreamina-seedance-2-5-260628',
    configModelKey: 'seedance25ModelId',
    seedance25: true,
    keyName: 'ark',
    aspectRatios: ['16:9', '9:16', '21:9', '4:3', '3:4', '1:1', 'adaptive'],
    resolutions: ['480p', '720p', '1080p', '4k'],
    durations: Array.from({ length: 27 }, (_, index) => index + 4),
    maxRefs: 50,
    refLimits: { reference: 50, frames: 2 },
    mediaLimits: { image: 30, video: 10, audio: 10, total: 50 },
    minRefs: 0,
    audio: true,
    nativeAudio: true,
    supportsMultimediaReferences: true,
    videoInputPriceMultiplier: 0.5981308411,
    notes: ''
  },
  {
    id: 'seedance-2-5-flash',
    name: 'Seedance 2.5 Flash',
    provider: 'seedance',
    apiModel: 'dreamina-seedance-2-5-flash-261115',
    seedance25: true,
    keyName: 'ark',
    aspectRatios: ['16:9', '9:16', '21:9', '4:3', '3:4', '1:1', 'adaptive'],
    resolutions: ['480p', '720p'],
    durations: Array.from({ length: 27 }, (_, index) => index + 4),
    maxRefs: 20,
    refLimits: { reference: 20, frames: 2 },
    mediaLimits: { image: 10, video: 5, audio: 5, total: 20 },
    minRefs: 0,
    audio: true,
    nativeAudio: true,
    supportsMultimediaReferences: true,
    videoInputPriceMultiplier: 0.5981308411,
    notes: ''
  },
  {
    id: 'seedance-2',
    name: 'Seedance 2.0',
    provider: 'seedance',
    apiModel: 'dreamina-seedance-2-0-260128',
    keyName: 'ark',
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'],
    resolutions: ['480p', '720p', '1080p'],
    durations: [4, 5, 6, 8, 10, 12, 15],
    maxRefs: 6,
    refLimits: { reference: 6, frames: 2 },
    minRefs: 0,
    audio: true,
    notes: 'ByteDance vía BytePlus ModelArk. Video con audio sincronizado. Modo Referencias: mencioná las imágenes con @image1, @image2… en el prompt. El ID exacto se ajusta en Configuración.'
  },
  {
    id: 'seedance-2-mini',
    name: 'Seedance 2.0 Mini',
    provider: 'seedance',
    apiModel: 'dreamina-seedance-2-0-mini-260615',
    keyName: 'ark',
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'],
    resolutions: ['480p', '720p'],
    durations: [4, 5, 6, 8, 10, 12],
    maxRefs: 6,
    refLimits: { reference: 6, frames: 2 },
    minRefs: 0,
    audio: false,
    notes: 'La variante económica: ideal para iterar barato antes de tirar la versión final con el grande. Hasta 720p, sin audio. El ID exacto se ajusta en Configuración.'
  },
  {
    id: 'minimax-h3',
    name: 'MiniMax H3',
    provider: 'minimax',
    apiModel: 'MiniMax-H3',
    keyName: 'minimax',
    aspectRatios: ['16:9', '9:16', '21:9', '4:3', '3:4', '1:1', 'adaptive'],
    resolutions: ['768P', '2K'],
    durations: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    maxRefs: 12,
    refLimits: { reference: 12, frames: 2 },
    mediaLimits: { image: 9, video: 3, audio: 3, total: 12 },
    minRefs: 0,
    audio: true,
    nativeAudio: true,
    supportsContextIr: true,
    supportsRegeneration2K: true,
    notes: 'Video multimodal con audio estéreo nativo. Admite texto, hasta 9 imágenes, 3 videos y 3 audios de referencia (12 archivos en total), o fotogramas de inicio y fin. Context-IR puede enriquecer el prompt antes de generar.'
  },
  {
    id: 'gemini-omni-1-2-flash',
    name: 'Gemini Omni 1.2 Flash',
    provider: 'omni',
    apiModel: 'gemini-omni-1.2-flash',
    // Google routes 1.1 to 1.2 on 2026-12-03; older requests and assets resolve here.
    replaces: 'gemini-omni-1-1-flash',
    keyName: 'gemini',
    aspectRatios: ['16:9', '9:16'],
    resolutions: ['360p', '720p', '1080p', '4K'],
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    modeMaxDuration: { frames: 10, extend: 10 },
    maxRefs: 9,
    refLimits: { reference: 9, frames: 2, edit: 7, extend: 7 },
    mediaLimits: { image: 6, video: 3, audio: 0, total: 9 },
    omniLimits: { editSeconds: 15, extendTotalSeconds: 30, shortClipSeconds: 10, longClipVideoRefs: 1, referenceVideoSeconds: 3, conversationRetentionDays: 55 },
    minRefs: 0,
    audio: true,
    nativeAudio: true,
    supportsMultimediaReferences: true,
    supportsEditing: true,
    supportsExtension: true,
    supportsStatefulEditing: true,
    inputPricePerMillionTokens: 1.50,
    thoughtPricePerMillionTokens: 9,
    notes: 'Google Gemini Omni 1.2 Flash. Genera video y audio nativos de 3 a 15 segundos, con hasta 6 imágenes y clips cortos de referencia. Admite inicio y fin, edición conversacional, extensiones hasta 30 segundos y reescalado de un borrador a 1080p o 4K. La API no admite audio subido como referencia; Google sólo evaluó prompts en inglés.'
  },
  {
    id: 'heygen-video-1', name: 'HeyGen Video 1.0', provider: 'heygen-scene', family: 'HeyGen', keyName: 'heygen',
    apiModel: 'heygen-video-1', aspectRatios: ['16:9','9:16','21:9','4:3','3:4','1:1','adaptive'],
    resolutions: ['768p','480p','1080p','2k'], durations: [5,6,7,8,9,10,11,12,13,14,15],
    modes: ['reference','first'], maxRefs: 12, minRefs: 0, refLimits: {reference:12,first:1},
    mediaLimits: {image:9,video:3,audio:3,total:12}, supportsMultimediaReferences: true,
    audio:true, alwaysAudio:true, notes: ''
  },
  {
    id: 'heygen-avatar-iii',
    name: 'HeyGen · Avatar III',
    provider: 'heygen',
    engine: 'avatar_iii',
    requiresRegisteredCharacter: true,
    keyName: 'heygen',
    aspectRatios: ['16:9', '9:16', '4:5', '5:4', '1:1', 'auto'],
    resolutions: ['720p', '1080p'],
    durations: [5, 10, 15, 30, 60],
    maxRefs: 0,
    minRefs: 0,
    audio: true,
    durationDriven: false,
    apiPricePerSecond: 0.0167,
    notes: 'Modelo base de HeyGen. Necesita el ID de un avatar de tu cuenta de HeyGen.'
  },
  {
    id: 'heygen-avatar-iv',
    name: 'HeyGen · Avatar IV',
    provider: 'heygen',
    engine: 'avatar_iv',
    requiresRegisteredCharacter: true,
    supportsMotion: true,
    keyName: 'heygen',
    aspectRatios: ['16:9', '9:16', '4:5', '5:4', '1:1', 'auto'],
    resolutions: ['720p', '1080p'],
    durations: [5, 10, 15, 30, 60],
    maxRefs: 0,
    minRefs: 0,
    audio: true,
    durationDriven: false,
    apiPricePerSecond: 0.0667,
    notes: 'Avatar IV sobre un avatar de tu cuenta de HeyGen. Permite movimiento y expresividad; el coste exacto depende del tipo de avatar.'
  },
  {
    id: 'heygen-image-iv',
    name: 'HeyGen · Imagen libre',
    provider: 'heygen',
    engine: 'avatar_iv',
    requiresRegisteredCharacter: false,
    supportsMotion: true,
    keyName: 'heygen',
    aspectRatios: ['16:9', '9:16', '4:5', '5:4', '1:1', 'auto'],
    resolutions: ['720p', '1080p'],
    durations: [5, 10, 15, 30, 60],
    maxRefs: 1,
    minRefs: 1,
    audio: true,
    durationDriven: false,
    apiPricePerSecond: 0.05,
    notes: 'Avatar IV sobre cualquier imagen. No necesita un avatar de HeyGen; requiere exactamente una imagen y una voz de HeyGen si se usa texto.'
  },
  {
    id: 'heygen-avatar-v',
    name: 'HeyGen · Avatar V',
    provider: 'heygen',
    engine: 'avatar_v',
    requiresRegisteredCharacter: true,
    supportsMotion: true,
    keyName: 'heygen',
    aspectRatios: ['16:9', '9:16', '4:5', '5:4', '1:1', 'auto'],
    resolutions: ['720p', '1080p'],
    durations: [5, 10, 15, 30, 60],
    maxRefs: 0,
    minRefs: 0,
    audio: true,
    durationDriven: false,
    apiPricePerSecond: 0.0667,
    notes: 'Máxima fidelidad. Exige un Digital Twin registrado y habilitado para Avatar V.'
  },
  ...['', '-turbo'].map(suffix => ({
    id: `heygen-avatar-6${suffix}`,
    name: `HeyGen · Avatar 6${suffix ? ' Turbo' : ''}`,
    provider: 'heygen',
    engine: `heygen-avatar-6${suffix}`,
    requiresRegisteredCharacter: true,
    supportsMotion: true,
    keyName: 'heygen',
    aspectRatios: ['16:9', '9:16', '4:5', '5:4', '1:1', 'auto'],
    resolutions: ['1080p', '2k'],
    durations: [5, 10, 15, 30, 60],
    maxRefs: 0,
    minRefs: 0,
    audio: true,
    durationDriven: false,
    // HeyGen does not publish the API rate; same estimate as Avatar V until a real charge is seen.
    apiPricePerSecond: 0.0667,
    notes: ''
  }))
];

VIDEO_MODELS.push(...SIRAY_VIDEO_MODELS, ...NEZHAGATE_VIDEO_MODELS, ...WAVESPEED_VIDEO_MODELS);

export function getVideoModel(id) {
  return VIDEO_MODELS.find((m) => m.id === id || m.replaces === id) || null;
}

export const AUDIO_MODELS = [
  ...['', '_turbo'].map(suffix => ({
    id: `eleven-v4${suffix.replace('_', '-')}`,
    name: `Eleven v4${suffix ? ' Turbo' : ''}`,
    provider: 'elevenlabs',
    apiModel: `eleven_v4${suffix}`,
    keyName: 'elevenlabs',
    supportsAudioTags: true,
    notes: ''
  })),
  {
    id: 'eleven-v3',
    name: 'Eleven v3',
    provider: 'elevenlabs',
    apiModel: 'eleven_v3',
    keyName: 'elevenlabs',
    supportsAudioTags: true,
    notes: 'Más expresivo. Admite indicaciones de interpretación entre corchetes.'
  },
  {
    id: 'eleven-multilingual-v2',
    name: 'Eleven Multilingual v2',
    provider: 'elevenlabs',
    apiModel: 'eleven_multilingual_v2',
    keyName: 'elevenlabs',
    supportsAudioTags: false,
    notes: 'Más estable para narraciones y voces que conservan mejor su identidad con v2.'
  }
];

// Alias conservado para los proyectos e historiales anteriores, cuyo modelo
// implícito siempre fue Eleven v3.
export const AUDIO_MODEL = AUDIO_MODELS.find((model) => model.id === 'eleven-v3');

export function getAudioModel(id) {
  return AUDIO_MODELS.find((model) => model.id === id || model.apiModel === id) || AUDIO_MODEL;
}

// Música con Suno (vía proveedor tipo sunoapi.org). Genera 2 variantes por
// pedido. Versiones de modelo de menor a mayor. V6 es la principal; las
// anteriores siguen aceptándose sólo por compatibilidad.
export const MUSIC_MODEL = {
  id: 'suno',
  name: 'Suno',
  provider: 'suno',
  keyName: 'suno',
  versions: ['V4', 'V4_5', 'V4_5PLUS', 'V4_5ALL', 'V5', 'V5_5', 'V6', 'V6_WILD', 'V6_MINI'],
  defaultVersion: 'V6',
  notes: 'Suno vía proveedor externo (URL y key en Configuración). Modo custom: letra + estilo/género + título. También instrumental. Genera 2 variantes por pedido.'
};

export function getImageModel(id) {
  return IMAGE_MODELS.find((m) => m.id === id) || null;
}
