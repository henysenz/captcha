import React, { createElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Camera, CameraView } from 'expo-camera';

/** En web, `react-native-webview` no está soportado; iframe con URL HTTPS del Worker (no srcDoc). */
function RecaptchaWebEmbed({ src, style, onMessage }) {
  const iframeRef = useRef(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const handler = (event) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      if (typeof event.data !== 'string') return;
      onMessage({ nativeEvent: { data: event.data } });
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onMessage]);

  if (Platform.OS !== 'web') return null;
  const flat = StyleSheet.flatten(style) || {};
  return createElement('iframe', {
    ref: iframeRef,
    src,
    title: 'reCAPTCHA',
    style: {
      border: 'none',
      width: '100%',
      height: '100%',
      backgroundColor: 'transparent',
      ...flat,
    },
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox',
  });
}

// Tu logo real dentro del proyecto.
const LOGO = require('./assets/LOGO_NEW.png');
const LOGIN_PHASE_1 = require('./assets/LOGIN_PHASE_1_NEW.png');
const LOGIN_PHASE_2 = require('./assets/LOGIN_PHASE_2_NEW.png');
/** Texto (gráfico), captcha “off”, captcha “on”. */
const CAPTCHA_TX_IMG = require('./assets/CAPTCHA_TX_V2.png');
const CAPTCHA_OFF = require('./assets/CAPTCHA_OFF_V2.png');
const CAPTCHA_ON = require('./assets/CAPTCHA_ON_V2.png');
// Worker: POST raíz valida token; GET /embed sirve el widget (HTTPS real — evita "Invalid site key" con srcDoc).
const CAPTCHA_WORKER_ORIGIN = 'https://captcha.yimebix282.workers.dev';
const CAPTCHA_VERIFY_URL = `${CAPTCHA_WORKER_ORIGIN}/`;
const CAPTCHA_EMBED_URL = `${CAPTCHA_WORKER_ORIGIN}/embed`;
const TEXTO2_IMG = require('./assets/texto2.png');
const FACETEC_IMG = require('./assets/facetec.png');
const MP_HOME_IMG = require('./assets/main.png');
const USER_SCREEN_IMG = require('./assets/user1.png');
const USER_SCREEN_W = 768;
const USER_SCREEN_H = 2475;
const TEXTO2_ASPECT = (() => {
  const fn = Image.resolveAssetSource;
  if (typeof fn !== 'function') return 214 / 43;
  const m = fn(TEXTO2_IMG);
  return m && m.width > 0 && m.height > 0 ? m.width / m.height : 214 / 43;
})();
// Elipse KYC: círculo + scaleX (evita la “pastilla” de borderRadius 9999).
const KYC_ELLIPSE_W = 158;
const KYC_ELLIPSE_H = 268;
const KYC_ELLIPSE_D = KYC_ELLIPSE_H;
const KYC_ELLIPSE_SCALE_X = KYC_ELLIPSE_W / KYC_ELLIPSE_D;
/** Anula el scaleX del óvalo para que el logo Facetec no se vea apretado horizontalmente. */
const KYC_OVAL_LOGO_UNSQUEEZE_X = KYC_ELLIPSE_D / KYC_ELLIPSE_W;
// Tono aproximado basado en el LOGO.png (MercadoPago).
const AMARILLO = '#FEE500';
const CALIBRATION_UI_ENABLED = false; // panel captcha/login avanzado (dev)
/** Menú oculto: mantené pulsado ~0,5 s la esquina superior derecha. Web: ?dev=1 */
const DEV_MENU_LONG_PRESS_MS = 500;

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const POSITION_TARGETS = {
  login2Input: { label: 'Campo para escribir', step: 'login2' },
  login2Continue: { label: 'Botón continuar', step: 'login2' },
};

function CalibrationBox({ rectPct, canvas, onChange, hint }) {
  const moveRef = useRef({ x: 0, y: 0 });
  const resizeRef = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const rectRef = useRef(rectPct);
  const canvasRef = useRef(canvas);

  useLayoutEffect(() => {
    rectRef.current = rectPct;
  }, [rectPct]);

  useLayoutEffect(() => {
    canvasRef.current = canvas;
  }, [canvas]);

  const { width: cw, height: ch } = canvas;
  const left = (rectPct.left / 100) * cw;
  const top = (rectPct.top / 100) * ch;
  const w = (rectPct.width / 100) * cw;
  const h = (rectPct.height / 100) * ch;

  const movePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const r = rectRef.current;
        const { width: cww, height: chh } = canvasRef.current;
        moveRef.current = {
          x: (r.left / 100) * cww,
          y: (r.top / 100) * chh,
        };
      },
      onPanResponderMove: (_, g) => {
        const r = rectRef.current;
        const { width: cww, height: chh } = canvasRef.current;
        const ww = (r.width / 100) * cww;
        const hh = (r.height / 100) * chh;
        const nx = clamp(moveRef.current.x + g.dx, 0, cww - ww);
        const ny = clamp(moveRef.current.y + g.dy, 0, chh - hh);
        onChange({
          left: (nx / cww) * 100,
          top: (ny / chh) * 100,
          width: r.width,
          height: r.height,
        });
      },
    })
  ).current;

  const resizePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const r = rectRef.current;
        const { width: cww, height: chh } = canvasRef.current;
        const rx = (r.left / 100) * cww;
        const ry = (r.top / 100) * chh;
        resizeRef.current = {
          x: rx,
          y: ry,
          w: (r.width / 100) * cww,
          h: (r.height / 100) * chh,
        };
      },
      onPanResponderMove: (_, g) => {
        const r = rectRef.current;
        const { width: cww, height: chh } = canvasRef.current;
        const nw = clamp(resizeRef.current.w + g.dx, 24, cww - resizeRef.current.x);
        const nh = clamp(resizeRef.current.h + g.dy, 24, chh - resizeRef.current.y);
        onChange({
          left: r.left,
          top: r.top,
          width: (nw / cww) * 100,
          height: (nh / chh) * 100,
        });
      },
    })
  ).current;

  return (
    <View
      style={[
        styles.calibrationBox,
        { left, top, width: w, height: h },
      ]}
      {...movePan.panHandlers}
    >
      {hint ? (
        <View style={styles.calibrationHint} pointerEvents="none">
          <Text style={styles.calibrationHintText}>{hint}</Text>
        </View>
      ) : null}
      <View style={styles.calibrationHandle} {...resizePan.panHandlers} />
    </View>
  );
}

export default function App() {
  // intro | login1 | login2 | captcha | kyc (cara + permiso) | kycBlank | mpHome | user
  const [step, setStep] = useState('intro');
  const [login2Text, setLogin2Text] = useState('');
  const [login2Focused, setLogin2Focused] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  /** Simula captcha resuelto: pasa a imagen captcha2 (Ingresar gris → azul en el asset). */
  const [captchaMockComplete, setCaptchaMockComplete] = useState(false);
  const [captchaVerifying, setCaptchaVerifying] = useState(false);
  const [kycFaceCamGranted, setKycFaceCamGranted] = useState(false);
  const [kycCaptureActive, setKycCaptureActive] = useState(false);
  const [kycFaceRootH, setKycFaceRootH] = useState(0);
  const [kycFaceTextoBlockH, setKycFaceTextoBlockH] = useState(0);
  const [login2Ready, setLogin2Ready] = useState(false);
  const [loadingActive, setLoadingActive] = useState(false);
  const [userViewportW, setUserViewportW] = useState(0);
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [positionToolActive, setPositionToolActive] = useState(false);
  const [positionToolTarget, setPositionToolTarget] = useState('login2Input');
  const [positionSaveMsg, setPositionSaveMsg] = useState('');
  const [devMenuOpen, setDevMenuOpen] = useState(false);
  const zonesSnapshotRef = useRef(null);
  const [activeTarget, setActiveTarget] = useState('login2Input');
  const [canvas, setCanvas] = useState({ width: 1, height: 1 });
  const [zones, setZones] = useState({
    login1Iniciar: { left: 12, top: 82.2, width: 76, height: 7.2 },
    login1Registrarse: { left: 12, top: 90.0, width: 76, height: 7.2 },
    login2Input: { left: 9.6, top: 18.0, width: 80.0, height: 34 / 8.96 },
    login2Continue: { left: 9.8, top: 25.2, width: 80.0, height: 6.9 },
    captchaText: { left: 8, top: 18, width: 84, height: 9 },
    captchaImg1: { left: 7, top: 24, width: 86, height: 34 },
    captchaImg2: { left: 7, top: 24, width: 86, height: 34 },
    mpHomeUser: { left: 73, top: 88, width: 24, height: 11 },
  });

  // Persistencia simple (web) para que, si recalibramos, quede guardado.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    try {
      const raw = globalThis?.localStorage?.getItem('mp_zones_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') setZones((prev) => ({ ...prev, ...parsed }));
    } catch {
      // noop
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    try {
      const q = new URLSearchParams(globalThis.location?.search || '');
      if (q.get('dev') === '1') setDevMenuOpen(true);
    } catch {
      // noop
    }
  }, []);

  const persistZones = useCallback(() => {
    if (Platform.OS === 'web') {
      try {
        globalThis?.localStorage?.setItem('mp_zones_v1', JSON.stringify(zones));
        globalThis?.navigator?.clipboard?.writeText(JSON.stringify(zones, null, 2));
      } catch {
        // noop
      }
    }
    setCalibrationMode(false);
  }, [zones]);

  // El amarillo arranca en 0 para que los 2s iniciales sean blanco total.
  const yellowScale = useRef(new Animated.Value(0.12)).current;
  const yellowOpacity = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoTranslateY = useRef(new Animated.Value(14)).current;
  const logoScale = useRef(new Animated.Value(0.94)).current;
  const login1Opacity = useRef(new Animated.Value(0)).current;
  const pageOpacity = useRef(new Animated.Value(1)).current;
  const login1LoadingOpacity = useRef(new Animated.Value(0)).current;
  const spinnerSpin = useRef(new Animated.Value(0)).current;
  const kycSpinnerSpin = useRef(new Animated.Value(0)).current;
  const captchaBlueBtnOpacity = useRef(new Animated.Value(0)).current;
  const kycFaceExpand = useRef(new Animated.Value(0)).current;
  const kycFaceChromeFade = useRef(new Animated.Value(1)).current;
  const kycCloserPillOpacity = useRef(new Animated.Value(0)).current;
  const kycHoldStillOpacity = useRef(new Animated.Value(0)).current;
  const kycOvalLayerOpacity = useRef(new Animated.Value(1)).current;
  const globalLoadingOpacity = useRef(new Animated.Value(0)).current;
  const isTransitioningRef = useRef(false);
  const timeoutRef = useRef(null);
  const kycHoldStillTimersRef = useRef({
    afterCloserHold: null,
    afterStillHold: null,
    afterOvalPause: null,
  });
  const didAutoRunRef = useRef(false);

  const clearKycHoldStillTimers = useCallback(() => {
    const t = kycHoldStillTimersRef.current;
    if (t.afterCloserHold) {
      clearTimeout(t.afterCloserHold);
      t.afterCloserHold = null;
    }
    if (t.afterStillHold) {
      clearTimeout(t.afterStillHold);
      t.afterStillHold = null;
    }
    if (t.afterOvalPause) {
      clearTimeout(t.afterOvalPause);
      t.afterOvalPause = null;
    }
  }, []);

  const startTwoStageLoading = useCallback(({ firstMs, secondMs, onStage2Start }) => {
    spinnerSpin.setValue(0);
    globalLoadingOpacity.setValue(0);
    setLogin2Ready(false);
    setLoadingActive(true);

    // Loop infinito: una vuelta y vuelta a 0. En web, duration 0 + native driver a veces no aplica el reset.
    const spinDriver = Platform.OS === 'web' ? false : true;
    const resetMs = Platform.OS === 'web' ? 16 : 0;
    const spinLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(spinnerSpin, {
          toValue: 1,
          duration: 900,
          easing: Easing.linear,
          useNativeDriver: spinDriver,
        }),
        Animated.timing(spinnerSpin, {
          toValue: 0,
          duration: resetMs,
          easing: Easing.linear,
          useNativeDriver: spinDriver,
        }),
      ]),
      { iterations: -1 }
    );

    Animated.timing(globalLoadingOpacity, {
      toValue: 0.72,
      duration: 110,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      spinLoop.start();
    });

    const t1 = setTimeout(() => {
      onStage2Start?.();

      const t2 = setTimeout(() => {
        spinLoop.stop();
        spinnerSpin.stopAnimation(() => spinnerSpin.setValue(0));
        Animated.timing(globalLoadingOpacity, {
          toValue: 0,
          duration: 140,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }).start(() => {
          setLogin2Ready(true);
          setLoadingActive(false);
        });
      }, secondMs);

      timeoutRef.current = t2;
    }, firstMs);

    // Reusamos timeoutRef para limpieza simple al reset
    timeoutRef.current = t1;
  }, [globalLoadingOpacity, spinnerSpin]);

  useEffect(() => {
    if (step !== 'kyc') return undefined;

    (async () => {
      try {
        await Camera.requestCameraPermissionsAsync();
      } catch {
        // Web u otro entorno sin permisos nativos
      }
    })();

    kycSpinnerSpin.setValue(0);
    const spinDriver = Platform.OS === 'web' ? false : true;
    const resetMs = Platform.OS === 'web' ? 16 : 0;
    const spinLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(kycSpinnerSpin, {
          toValue: 1,
          duration: 900,
          easing: Easing.linear,
          useNativeDriver: spinDriver,
        }),
        Animated.timing(kycSpinnerSpin, {
          toValue: 0,
          duration: resetMs,
          easing: Easing.linear,
          useNativeDriver: spinDriver,
        }),
      ]),
      { iterations: -1 }
    );
    spinLoop.start();

    return () => {
      spinLoop.stop();
      kycSpinnerSpin.stopAnimation(() => kycSpinnerSpin.setValue(0));
    };
  }, [step, kycSpinnerSpin]);

  useEffect(() => {
    if (step !== 'kycBlank') return undefined;
    let alive = true;
    (async () => {
      try {
        const first = await Camera.getCameraPermissionsAsync();
        if (first.granted) {
          if (alive) setKycFaceCamGranted(true);
          return;
        }
        const req = await Camera.requestCameraPermissionsAsync();
        if (alive) setKycFaceCamGranted(req.granted);
      } catch {
        if (alive) setKycFaceCamGranted(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [step]);

  useEffect(() => {
    if (step === 'kycBlank') {
      kycOvalLayerOpacity.stopAnimation(() => { });
      kycOvalLayerOpacity.setValue(1);
      return undefined;
    }
    clearKycHoldStillTimers();
    kycCloserPillOpacity.stopAnimation(() => { });
    kycCloserPillOpacity.setValue(0);
    kycHoldStillOpacity.stopAnimation(() => { });
    kycHoldStillOpacity.setValue(0);
    kycOvalLayerOpacity.stopAnimation(() => { });
    kycOvalLayerOpacity.setValue(1);
    kycFaceExpand.setValue(0);
    kycFaceChromeFade.setValue(1);
    setKycCaptureActive(false);
    setKycFaceRootH(0);
    setKycFaceTextoBlockH(0);
    return undefined;
  }, [
    step,
    kycFaceExpand,
    kycFaceChromeFade,
    clearKycHoldStillTimers,
    kycCloserPillOpacity,
    kycHoldStillOpacity,
    kycOvalLayerOpacity,
  ]);

  const transitionTo = useCallback((nextStep, opts = {}) => {
    const snappy = Boolean(opts.snappy);
    isTransitioningRef.current = true;
    Animated.timing(pageOpacity, {
      toValue: 0,
      duration: snappy ? 55 : 170,
      easing: snappy ? Easing.out(Easing.quad) : Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setStep(nextStep);
      Animated.timing(pageOpacity, {
        toValue: 1,
        duration: snappy ? 70 : 260,
        easing: snappy ? Easing.linear : Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        isTransitioningRef.current = false;
      });
    });
  }, [pageOpacity]);

  const startPositionTool = useCallback((target = 'login2Input') => {
    zonesSnapshotRef.current = JSON.parse(JSON.stringify(zones));
    setPositionToolTarget(target);
    setActiveTarget(target);
    setPositionToolActive(true);
    setCalibrationMode(true);
    setPositionSaveMsg('');
    if (step !== 'login2') transitionTo('login2', { snappy: true });
  }, [zones, step, transitionTo]);

  const confirmPosition = useCallback(() => {
    try {
      if (Platform.OS === 'web') {
        globalThis?.localStorage?.setItem('mp_zones_v1', JSON.stringify(zones));
      }
    } catch {
      // noop
    }
    zonesSnapshotRef.current = null;
    setPositionToolActive(false);
    setCalibrationMode(false);
    const label = POSITION_TARGETS[positionToolTarget]?.label || 'Zona';
    setPositionSaveMsg(`${label}: guardado`);
    setTimeout(() => setPositionSaveMsg(''), 2800);
  }, [zones, positionToolTarget]);

  const cancelPositionTool = useCallback(() => {
    if (zonesSnapshotRef.current) {
      setZones(zonesSnapshotRef.current);
    }
    zonesSnapshotRef.current = null;
    setPositionToolActive(false);
    setCalibrationMode(false);
    setPositionSaveMsg('');
  }, []);

  const onKycFaceContinue = useCallback(() => {
    if (kycCaptureActive) return;
    clearKycHoldStillTimers();
    kycCloserPillOpacity.stopAnimation(() => { });
    kycHoldStillOpacity.stopAnimation(() => { });
    kycCloserPillOpacity.setValue(0);
    kycHoldStillOpacity.setValue(0);
    setKycCaptureActive(true);
    // 1) "Acércate" — fade in; 4 s visible; fade out. 2) "No te muevas" — igual.
    Animated.timing(kycCloserPillOpacity, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished: f1 }) => {
      if (!f1) return;
      kycHoldStillTimersRef.current.afterCloserHold = setTimeout(() => {
        kycHoldStillTimersRef.current.afterCloserHold = null;
        Animated.timing(kycCloserPillOpacity, {
          toValue: 0,
          duration: 380,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }).start(({ finished: f2 }) => {
          if (!f2) return;
          Animated.timing(kycHoldStillOpacity, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(({ finished: f3 }) => {
            if (!f3) return;
            kycHoldStillTimersRef.current.afterStillHold = setTimeout(() => {
              kycHoldStillTimersRef.current.afterStillHold = null;
              Animated.timing(kycHoldStillOpacity, {
                toValue: 0,
                duration: 380,
                easing: Easing.in(Easing.cubic),
                useNativeDriver: true,
              }).start(({ finished: f4 }) => {
                if (!f4) return;
                kycHoldStillTimersRef.current.afterOvalPause = setTimeout(() => {
                  kycHoldStillTimersRef.current.afterOvalPause = null;
                  Animated.timing(kycOvalLayerOpacity, {
                    toValue: 0,
                    duration: 620,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                  }).start(({ finished: f5 }) => {
                    if (!f5) return;
                    transitionTo('mpHome');
                  });
                }, 4000);
              });
            }, 4000);
          });
        });
      }, 4000);
    });
    Animated.parallel([
      Animated.timing(kycFaceChromeFade, {
        toValue: 0,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(kycFaceExpand, {
        toValue: 1,
        duration: 900,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        useNativeDriver: true,
      }),
    ]).start();
  }, [
    kycCaptureActive,
    kycCloserPillOpacity,
    kycFaceChromeFade,
    kycFaceExpand,
    kycOvalLayerOpacity,
    clearKycHoldStillTimers,
    kycHoldStillOpacity,
    transitionTo,
  ]);

  const runAnimation = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    clearKycHoldStillTimers();
    kycCloserPillOpacity.stopAnimation(() => { });
    kycCloserPillOpacity.setValue(0);
    kycHoldStillOpacity.stopAnimation(() => { });
    kycHoldStillOpacity.setValue(0);
    kycOvalLayerOpacity.stopAnimation(() => { });
    kycOvalLayerOpacity.setValue(1);

    // Volvemos al estado de intro.
    setStep('intro');
    setLogin2Text('');
    setLogin2Focused(false);
    setCaptchaToken('');
    setCaptchaMockComplete(false);
    setLogin2Ready(false);
    setLoadingActive(false);
    yellowScale.setValue(0.12);
    yellowOpacity.setValue(0);
    logoOpacity.setValue(0);
    logoTranslateY.setValue(14);
    logoScale.setValue(0.94);
    login1Opacity.setValue(0);
    pageOpacity.setValue(1);
    login1LoadingOpacity.setValue(0);
    spinnerSpin.setValue(0);
    kycSpinnerSpin.setValue(0);
    kycFaceExpand.setValue(0);
    kycFaceChromeFade.setValue(1);
    setKycCaptureActive(false);
    globalLoadingOpacity.setValue(0);
    isTransitioningRef.current = false;

    timeoutRef.current = setTimeout(() => {
      // Logo aparece + amarillo "se expande" suave.
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(logoTranslateY, {
          // "uppie" sutil: sube un poco mientras aparece
          toValue: -4,
          duration: 760,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 760,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(yellowOpacity, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        // Expansión radial suave: nace arriba-centro y crece orgánico.
        Animated.timing(yellowScale, {
          toValue: 1,
          duration: 1350,
          easing: Easing.out(Easing.exp),
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Cuando termina la expansión amarilla, pasamos a la pantalla de login 1.
        setStep('login1');
        Animated.timing(login1Opacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
    }, 2000);
  }, [
    clearKycHoldStillTimers,
    kycCloserPillOpacity,
    kycHoldStillOpacity,
    kycOvalLayerOpacity,
    login1Opacity,
    logoOpacity,
    logoScale,
    logoTranslateY,
    pageOpacity,
    yellowOpacity,
    yellowScale,
  ]);

  useEffect(() => {
    if (didAutoRunRef.current) return;
    didAutoRunRef.current = true;
    runAnimation();

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [runAnimation]);

  const handleAnyLoginButton = () => {
    if (isTransitioningRef.current) return;

    // Carga 2s en login1, pasa a login2, sigue 2s cargando.
    startTwoStageLoading({
      firstMs: 2000,
      secondMs: 2000,
      onStage2Start: () => transitionTo('login2', { snappy: true }),
    });
  };

  const handleContinueToCaptcha = () => {
    setCaptchaMockComplete(false);
    transitionTo('captcha');
  };

  const goCaptchaCalibrate = (target) => {
    setActiveTarget(target);
    setCalibrationMode(true);

    if (target === 'captchaImg2') {
      if (step === 'captcha') {
        setCaptchaMockComplete(true);
      } else {
        transitionTo('captcha');
        setTimeout(() => setCaptchaMockComplete(true), 400);
      }
      return;
    }

    if (target === 'captchaImg1') {
      setCaptchaMockComplete(false);
    }

    if (step !== 'captcha') {
      transitionTo('captcha');
    }
  };

  const verifyCaptchaWithBackend = useCallback(async (token) => {
    if (!token) return false;
    try {
      const res = await fetch(CAPTCHA_VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data?.success);
    } catch {
      return false;
    }
  }, []);

  const handleCaptchaWebMessage = useCallback(async (event) => {
    try {
      const raw = event.nativeEvent?.data ?? '';
      const payload = JSON.parse(typeof raw === 'string' && raw ? raw : '{}');
      if (payload.type === 'ok' && payload.token) {
        setCaptchaVerifying(true);
        setCaptchaToken(payload.token);
        const isValid = await verifyCaptchaWithBackend(payload.token);
        setCaptchaMockComplete(isValid);
        if (!isValid) setCaptchaToken('');
        setCaptchaVerifying(false);
      } else {
        setCaptchaToken('');
        setCaptchaMockComplete(false);
        setCaptchaVerifying(false);
      }
    } catch {
      setCaptchaToken('');
      setCaptchaMockComplete(false);
      setCaptchaVerifying(false);
    }
  }, [verifyCaptchaWithBackend]);

  const NativeCaptchaWebView = useMemo(() => {
    if (Platform.OS === 'web') return null;
    return require('react-native-webview').WebView;
  }, []);

  useEffect(() => {
    if (step !== 'captcha') {
      captchaBlueBtnOpacity.setValue(0);
      return;
    }
    if (!captchaMockComplete) {
      captchaBlueBtnOpacity.setValue(0);
      return;
    }
    Animated.timing(captchaBlueBtnOpacity, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [step, captchaMockComplete, captchaBlueBtnOpacity]);

  const renderContent = () => {
    if (step === 'intro') {
      return (
        <>
          {/* Capa amarilla que "se come" el blanco con una expansión suave */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.yellowFill,
              {
                opacity: yellowOpacity,
                transform: [{ scale: yellowScale }],
              },
            ]}
          />

          {/* Logo en parte central superior */}
          <Animated.View
            style={[
              styles.logoWrapper,
              {
                opacity: logoOpacity,
                transform: [{ translateY: logoTranslateY }, { scale: logoScale }],
              },
            ]}
          >
            <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          </Animated.View>
        </>
      );
    }

    if (step === 'login1') {
      const spin = spinnerSpin.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
      });

      return (
        <Animated.View style={[styles.loginScreen, { opacity: pageOpacity }]}>
          <Animated.View
            style={[
              styles.loginImageTouchContainer,
              { opacity: login1Opacity },
            ]}
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              setCanvas({ width, height });
            }}
          >
            <Image
              source={LOGIN_PHASE_1}
              style={styles.loginImage}
              resizeMode="stretch"
            />

            {/* Zonas táctiles invisibles sobre los botones dibujados en la imagen */}
            <Pressable
              style={[
                styles.hotspot,
                {
                  left: `${zones.login1Iniciar.left}%`,
                  top: `${zones.login1Iniciar.top}%`,
                  width: `${zones.login1Iniciar.width}%`,
                  height: `${zones.login1Iniciar.height}%`,
                },
              ]}
              onPress={handleAnyLoginButton}
            />
            <Pressable
              style={[
                styles.hotspot,
                {
                  left: `${zones.login1Registrarse.left}%`,
                  top: `${zones.login1Registrarse.top}%`,
                  width: `${zones.login1Registrarse.width}%`,
                  height: `${zones.login1Registrarse.height}%`,
                },
              ]}
              onPress={handleAnyLoginButton}
            />
            {calibrationMode && (activeTarget === 'login1Iniciar' || activeTarget === 'login1Registrarse') ? (
              <CalibrationBox
                rectPct={zones[activeTarget]}
                canvas={canvas}
                onChange={(next) => setZones((prev) => ({ ...prev, [activeTarget]: next }))}
              />
            ) : null}
          </Animated.View>
        </Animated.View>
      );
    }

    if (step === 'login2') {
      return (
        <Animated.View style={[styles.loginScreen, { opacity: pageOpacity }]}>
          <View
            style={styles.loginImageTouchContainer}
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              setCanvas({ width, height });
            }}
          >
            <Image
              source={LOGIN_PHASE_2}
              style={styles.loginImage}
              resizeMode="stretch"
            />

            {/* Oculta los números "prellenados" que vienen dibujados en la imagen cuando escribes */}
            {(login2Focused || login2Text.length > 0) ? (
              <View
                pointerEvents="none"
                style={[
                  styles.login2MaskPrintedValue,
                  {
                    left: `${zones.login2Input.left}%`,
                    top: `${zones.login2Input.top}%`,
                    width: `${zones.login2Input.width}%`,
                    height: `${zones.login2Input.height}%`,
                  },
                ]}
              />
            ) : null}

            {positionToolActive ? (
              <View
                pointerEvents="none"
                style={[
                  styles.positionPreview,
                  {
                    left: `${zones.login2Input.left}%`,
                    top: `${zones.login2Input.top}%`,
                    width: `${zones.login2Input.width}%`,
                    height: `${zones.login2Input.height}%`,
                  },
                ]}
              >
                <Text style={styles.positionPreviewText}>1234567890</Text>
              </View>
            ) : null}

            {/* Campo funcional en la zona que marca la imagen */}
            <TextInput
              value={login2Text}
              onChangeText={setLogin2Text}
              placeholder=""
              placeholderTextColor="transparent"
              editable={!positionToolActive}
              pointerEvents={positionToolActive ? 'none' : 'auto'}
              onFocus={() => setLogin2Focused(true)}
              onBlur={() => setLogin2Focused(false)}
              style={[
                styles.login2TopInput,
                positionToolActive && styles.login2TopInputGhost,
                {
                  left: `${zones.login2Input.left}%`,
                  top: `${zones.login2Input.top}%`,
                  width: `${zones.login2Input.width}%`,
                  height: `${zones.login2Input.height}%`,
                },
              ]}
            />

            {/* Botón continuar funcional sobre la zona del mockup */}
            <Pressable
              style={[
                styles.login2ContinueHotspot,
                {
                  left: `${zones.login2Continue.left}%`,
                  top: `${zones.login2Continue.top}%`,
                  width: `${zones.login2Continue.width}%`,
                  height: `${zones.login2Continue.height}%`,
                },
              ]}
              onPress={login2Ready ? handleContinueToCaptcha : undefined}
            />
            {positionToolActive && positionToolTarget === 'login2Input' ? (
              <CalibrationBox
                rectPct={zones.login2Input}
                canvas={canvas}
                hint="Arrastrá · esquina = tamaño"
                onChange={(next) => setZones((prev) => ({ ...prev, login2Input: next }))}
              />
            ) : null}
            {positionToolActive && positionToolTarget === 'login2Continue' ? (
              <CalibrationBox
                rectPct={zones.login2Continue}
                canvas={canvas}
                hint="Zona del botón Continuar"
                onChange={(next) => setZones((prev) => ({ ...prev, login2Continue: next }))}
              />
            ) : null}
            {calibrationMode && !positionToolActive && activeTarget === 'login2Input' ? (
              <CalibrationBox
                rectPct={zones[activeTarget]}
                canvas={canvas}
                onChange={(next) => setZones((prev) => ({ ...prev, [activeTarget]: next }))}
              />
            ) : null}

          </View>
        </Animated.View>
      );
    }

    if (step === 'kycBlank') {
      // Borde inferior del óvalo ~ mitad de la pantalla; arriba pegado sin recorte → zoom anclado arriba + escala máx. medida.
      const rootPadTop = 8;
      const insetBottom = 8;
      const ovalTopY = rootPadTop + kycFaceTextoBlockH;
      const midY = kycFaceRootH > 0 ? kycFaceRootH * 0.5 : 320;
      const maxOvalH =
        kycFaceRootH > 40 && kycFaceTextoBlockH > 0
          ? Math.max(midY - ovalTopY - insetBottom, KYC_ELLIPSE_H * 1.06)
          : KYC_ELLIPSE_H * 1.45;
      let maxScale = maxOvalH / KYC_ELLIPSE_H;
      maxScale = Math.min(Math.max(maxScale, 1.06), 1.92);

      const ovalScale = kycFaceExpand.interpolate({
        inputRange: [0, 1],
        outputRange: [1, maxScale],
      });
      const ovalPinTop = kycFaceExpand.interpolate({
        inputRange: [0, 1],
        outputRange: [0, (KYC_ELLIPSE_H * (maxScale - 1)) / 2],
      });
      // El logo ya está en el óvalo pero fuera de vista (abajo); al expandir se desliza y se “descubre” dentro del clip — sin fade al tocar Continuar.
      const facetecRevealY = kycFaceExpand.interpolate({
        inputRange: [0, 1],
        outputRange: [72, 0],
        extrapolate: 'clamp',
      });
      return (
        <Animated.View
          style={[styles.kycScreen, styles.kycFaceRoot, { opacity: pageOpacity }]}
          onLayout={(e) => setKycFaceRootH(e.nativeEvent.layout.height)}
        >
          <Animated.View
            style={[styles.kycFaceTextoWrap, { opacity: kycFaceChromeFade }]}
            pointerEvents={kycCaptureActive ? 'none' : 'auto'}
            onLayout={(e) => setKycFaceTextoBlockH(e.nativeEvent.layout.height)}
          >
            <Image
              source={TEXTO2_IMG}
              style={[styles.kycFaceTextoBanner, { aspectRatio: TEXTO2_ASPECT }]}
              resizeMode="contain"
              accessibilityLabel="Ubicá tu cara en el óvalo y tocá continuar"
            />
          </Animated.View>
          <View style={styles.kycFaceBody}>
            <Animated.View
              style={[
                styles.kycFaceEllipseShiftWrap,
                { transform: [{ translateY: ovalPinTop }] },
              ]}
            >
              <View style={styles.kycHoldStillPillStack} pointerEvents="none">
                <Animated.View
                  style={[styles.kycHoldStillPillOverlayLayer, { opacity: kycCloserPillOpacity }]}
                >
                  <View style={styles.kycHoldStillPillInner}>
                    <View style={styles.kycHoldStillPill}>
                      <Text style={styles.kycHoldStillPillText}>Ahora acércate a la cámara</Text>
                    </View>
                  </View>
                </Animated.View>
                <Animated.View
                  style={[styles.kycHoldStillPillOverlayLayer, { opacity: kycHoldStillOpacity }]}
                >
                  <View style={styles.kycHoldStillPillInner}>
                    <View style={styles.kycHoldStillPill}>
                      <Text style={styles.kycHoldStillPillText}>Por favor, no te muevas</Text>
                    </View>
                  </View>
                </Animated.View>
              </View>
              <Animated.View style={{ opacity: kycOvalLayerOpacity }}>
                <Animated.View
                  style={[
                    styles.kycFaceEllipseScaleWrap,
                    { transform: [{ scale: ovalScale }] },
                  ]}
                >
                  <View
                    style={[
                      styles.kycFaceEllipseFrame,
                      { width: KYC_ELLIPSE_W, height: KYC_ELLIPSE_H },
                    ]}
                  >
                    <View
                      style={[
                        styles.kycFaceEllipseCircle,
                        {
                          width: KYC_ELLIPSE_D,
                          height: KYC_ELLIPSE_D,
                          borderRadius: KYC_ELLIPSE_D / 2,
                          left: KYC_ELLIPSE_W / 2 - KYC_ELLIPSE_D / 2,
                          top: KYC_ELLIPSE_H / 2 - KYC_ELLIPSE_D / 2,
                          transform: [{ scaleX: KYC_ELLIPSE_SCALE_X }],
                        },
                      ]}
                    >
                      <View style={styles.kycFaceOvalClip}>
                        {kycFaceCamGranted && Platform.OS !== 'web' ? (
                          <CameraView style={styles.kycFaceCamera} facing="front" />
                        ) : (
                          <View style={styles.kycFaceOvalFallback} />
                        )}
                      </View>
                      <Animated.View
                        style={[
                          styles.kycFacetecInsideOval,
                          {
                            transform: [
                              { translateY: facetecRevealY },
                              { scaleX: KYC_OVAL_LOGO_UNSQUEEZE_X },
                            ],
                          },
                        ]}
                        pointerEvents="none"
                      >
                        <Image
                          source={FACETEC_IMG}
                          style={styles.kycFacetecLogo}
                          resizeMode="contain"
                          accessibilityLabel="Facetec"
                        />
                      </Animated.View>
                    </View>
                  </View>
                </Animated.View>
              </Animated.View>
            </Animated.View>
            <Animated.View
              style={[styles.kycFaceContinueWrap, { opacity: kycFaceChromeFade }]}
              pointerEvents={kycCaptureActive ? 'none' : 'box-none'}
            >
              <Pressable
                onPress={onKycFaceContinue}
                disabled={kycCaptureActive}
                style={({ pressed }) => [
                  styles.kycFaceContinue,
                  pressed && !kycCaptureActive && { opacity: 0.92 },
                ]}
              >
                <Text style={styles.kycFaceContinueText}>Continuar</Text>
              </Pressable>
            </Animated.View>
          </View>
        </Animated.View>
      );
    }

    if (step === 'mpHome') {
      return (
        <Animated.View style={[styles.mpHomeRoot, { opacity: pageOpacity }]}>
          <StatusBar style="dark" />
          <View
            style={styles.loginImageTouchContainer}
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              setCanvas({ width, height });
            }}
          >
            <Image
              source={MP_HOME_IMG}
              style={styles.mpHomeImage}
              resizeMode="stretch"
              accessibilityLabel="Inicio Mercado Pago"
            />
            <Pressable
              style={[
                styles.hotspot,
                {
                  left: `${zones.mpHomeUser.left}%`,
                  top: `${zones.mpHomeUser.top}%`,
                  width: `${zones.mpHomeUser.width}%`,
                  height: `${zones.mpHomeUser.height}%`,
                },
              ]}
              onPress={() => transitionTo('user')}
            />
          </View>
        </Animated.View>
      );
    }

    if (step === 'user') {
      return (
        <Animated.View style={[styles.mpHomeRoot, { opacity: pageOpacity }]}>
          <StatusBar style="dark" />
          <View
            style={styles.userViewport}
            onLayout={(e) => setUserViewportW(e.nativeEvent.layout.width)}
          >
            <ScrollView
              style={styles.userScroll}
              contentContainerStyle={styles.userScrollContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {userViewportW > 0 ? (
                <Image
                  source={USER_SCREEN_IMG}
                  style={[
                    styles.userScreenImage,
                    { width: userViewportW, height: (userViewportW * USER_SCREEN_H) / USER_SCREEN_W },
                  ]}
                  resizeMode="cover"
                  accessibilityLabel="Pantalla de usuario"
                />
              ) : null}
            </ScrollView>
          </View>
        </Animated.View>
      );
    }

    if (step === 'kyc') {
      return (
        <Animated.View style={[styles.kycScreen, { opacity: pageOpacity }]}>
          <View style={styles.kycInnerCentered}>
            <Text style={styles.kycMainText}>
              Usaremos el reconocimiento facial para confirmar que la cuenta te pertenece
            </Text>
            <Animated.View
              style={[
                styles.kycSpinner,
                styles.kycSpinnerMargin,
                {
                  transform: [
                    {
                      rotate: kycSpinnerSpin.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '360deg'],
                      }),
                    },
                  ],
                },
              ]}
            />
            <Text style={styles.kycLoadingLabel}>Cargando</Text>
          </View>
        </Animated.View>
      );
    }

    // step === 'captcha'
    return (
      <Animated.View style={[styles.loginScreen, { opacity: pageOpacity }]}>
        <View
          style={styles.loginImageTouchContainer}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setCanvas({ width, height });
          }}
        >
          <View style={styles.captchaScreenBg}>
            {/* Texto (imagen CAPTCHA_TX) */}
            <View
              style={[
                styles.captchaZone,
                {
                  left: `${zones.captchaText.left}%`,
                  top: `${zones.captchaText.top}%`,
                  width: `${zones.captchaText.width}%`,
                  height: `${zones.captchaText.height}%`,
                },
              ]}
            >
              <Image source={CAPTCHA_TX_IMG} style={styles.captchaZoneImg} resizeMode="contain" />
            </View>

            {captchaVerifying ? (
              <Text style={styles.captchaStatusText}>Validando captcha...</Text>
            ) : null}
            <View
              style={[
                styles.captchaZone,
                styles.recaptchaInset,
                {
                  left: `${zones.captchaImg1.left}%`,
                  top: `${zones.captchaImg1.top}%`,
                  width: `${zones.captchaImg1.width}%`,
                  height: `${zones.captchaImg1.height}%`,
                },
              ]}
            >
              {Platform.OS === 'web' ? (
                <RecaptchaWebEmbed
                  src={CAPTCHA_EMBED_URL}
                  style={styles.recaptchaWebView}
                  onMessage={handleCaptchaWebMessage}
                />
              ) : NativeCaptchaWebView ? (
                <NativeCaptchaWebView
                  source={{ uri: CAPTCHA_EMBED_URL }}
                  style={styles.recaptchaWebView}
                  javaScriptEnabled
                  domStorageEnabled
                  originWhitelist={['*']}
                  scrollEnabled={false}
                  onMessage={handleCaptchaWebMessage}
                />
              ) : null}
            </View>
            {captchaMockComplete ? (
              <Animated.View
                style={[
                  styles.captchaZone,
                  {
                    left: `${zones.captchaImg1.left}%`,
                    top: `${zones.captchaImg1.top}%`,
                    width: `${zones.captchaImg1.width}%`,
                    height: `${zones.captchaImg1.height}%`,
                    opacity: captchaBlueBtnOpacity,
                  },
                ]}
              >
                <Pressable
                  style={styles.captchaZoneFill}
                  onPress={() => {
                    if (!captchaVerifying) transitionTo('kyc');
                  }}
                >
                  <Image source={CAPTCHA_ON} style={styles.captchaZoneImg} resizeMode="contain" />
                </Pressable>
              </Animated.View>
            ) : null}
          </View>
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.appRoot}>
        {renderContent()}
      </View>

      {/* Overlay global de carga (persiste entre pantallas) */}
      {loadingActive ? (
        <Animated.View
          pointerEvents={login2Ready ? 'none' : 'auto'}
          style={[styles.loadingOverlay, { opacity: globalLoadingOpacity }]}
        >
          <Animated.View
            style={[
              styles.spinner,
              {
                transform: [
                  {
                    rotate: spinnerSpin.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              },
            ]}
          />
        </Animated.View>
      ) : null}

      {/* Posicionador: solo visible mientras ajustás (se abre desde menú dev) */}
      {positionToolActive ? (
        <View style={styles.positionToolWrap} pointerEvents="box-none">
          {positionSaveMsg ? (
            <View style={styles.positionSaveToast}>
              <Text style={styles.positionSaveToastText}>{positionSaveMsg}</Text>
            </View>
          ) : null}
          <View style={styles.positionToolPanel}>
            <Text style={styles.positionToolTitle}>Posicionar elementos</Text>
            <View style={styles.positionToolTargetRow}>
              {Object.entries(POSITION_TARGETS).map(([key, meta]) => (
                <Pressable
                  key={key}
                  onPress={() => {
                    setPositionToolTarget(key);
                    setActiveTarget(key);
                  }}
                  style={({ pressed }) => [
                    styles.positionToolTargetBtn,
                    positionToolTarget === key && styles.positionToolTargetBtnActive,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text
                    style={[
                      styles.positionToolTargetBtnText,
                      positionToolTarget === key && styles.positionToolTargetBtnTextActive,
                    ]}
                  >
                    {meta.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.positionToolActions}>
              <Pressable
                onPress={cancelPositionTool}
                style={({ pressed }) => [
                  styles.positionToolBtnCancel,
                  pressed && styles.positionToolBtnPressed,
                ]}
              >
                <Text style={styles.positionToolBtnCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                onPress={confirmPosition}
                style={({ pressed }) => [
                  styles.positionToolBtnOk,
                  pressed && styles.positionToolBtnPressed,
                ]}
              >
                <Text style={styles.positionToolBtnOkText}>Lugar correcto</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Zona invisible: long-press esquina superior derecha → menú desarrollo */}
      <Pressable
        style={styles.devMenuTrigger}
        onLongPress={() => setDevMenuOpen((v) => !v)}
        delayLongPress={DEV_MENU_LONG_PRESS_MS}
        accessibilityLabel="Menú de desarrollo"
      />

      {devMenuOpen ? (
        <View style={styles.devMenuOverlay}>
          <Pressable style={styles.devMenuBackdrop} onPress={() => setDevMenuOpen(false)} />
          <View style={styles.devMenuPanel}>
            <Text style={styles.devMenuTitle}>Desarrollo</Text>
            <Pressable
              style={styles.devMenuItem}
              onPress={() => {
                setDevMenuOpen(false);
                startPositionTool('login2Input');
              }}
            >
              <Text style={styles.devMenuItemText}>Posicionar campo</Text>
            </Pressable>
            <Pressable
              style={styles.devMenuItem}
              onPress={() => {
                setDevMenuOpen(false);
                transitionTo('mpHome', { snappy: true });
              }}
            >
              <Text style={styles.devMenuItemText}>Ir a main</Text>
            </Pressable>
            <Pressable
              style={styles.devMenuItem}
              onPress={() => {
                setDevMenuOpen(false);
                transitionTo('user', { snappy: true });
              }}
            >
              <Text style={styles.devMenuItemText}>Ir a user1</Text>
            </Pressable>
            <Pressable
              style={styles.devMenuItem}
              onPress={() => {
                setDevMenuOpen(false);
                runAnimation();
              }}
            >
              <Text style={styles.devMenuItemText}>Ver animación</Text>
            </Pressable>
            <Pressable style={styles.devMenuClose} onPress={() => setDevMenuOpen(false)}>
              <Text style={styles.devMenuCloseText}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {CALIBRATION_UI_ENABLED ? (
        <View style={styles.calibrationPanel}>
          <Pressable onPress={persistZones} style={styles.calibBtn}>
            <Text style={styles.calibBtnText}>calibrar</Text>
          </Pressable>
          <Pressable
            onPress={() => goCaptchaCalibrate('captchaText')}
            style={[styles.calibBtn, activeTarget === 'captchaText' && calibrationMode ? styles.calibBtnActive : null]}
          >
            <Text style={styles.calibBtnText}>texto</Text>
          </Pressable>
          <Pressable
            onPress={() => goCaptchaCalibrate('captchaImg1')}
            style={[styles.calibBtn, activeTarget === 'captchaImg1' && calibrationMode ? styles.calibBtnActive : null]}
          >
            <Text style={styles.calibBtnText}>captcha1</Text>
          </Pressable>
          <Pressable
            onPress={() => goCaptchaCalibrate('captchaImg2')}
            style={[styles.calibBtn, activeTarget === 'captchaImg2' && calibrationMode ? styles.calibBtnActive : null]}
          >
            <Text style={styles.calibBtnText}>captcha2</Text>
          </Pressable>
          <Pressable
            onPress={() => setCaptchaMockComplete((v) => !v)}
            style={[styles.calibBtn, captchaMockComplete ? styles.calibBtnWarn : null]}
          >
            <Text style={styles.calibBtnText}>ok</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    position: 'relative',
  },

  appRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#fff',
  },

  yellowFill: {
    position: 'absolute',
    // "Mancha" grande para que la expansión se vea suave y no robótica.
    width: '180%',
    height: '180%',
    top: '-78%',
    left: '-40%',
    borderRadius: 9999,
    backgroundColor: AMARILLO,
    zIndex: 1,
  },

  logoWrapper: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 2, // para que el logo quede por encima del amarillo
  },

  logo: {
    width: 176,
    height: 88,
  },

  loginScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loginImageTouchContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },

  loginImage: {
    width: '100%',
    height: '100%',
  },

  login2MaskPrintedValue: {
    position: 'absolute',
    backgroundColor: '#fff',
    // Un poco de padding visual para que tape solo el texto dibujado
    transform: [{ translateY: 2 }],
  },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },

  spinner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 5,
    borderColor: '#3483FA', // azul
    borderTopColor: 'transparent', // círculo incompleto
  },

  hotspot: {
    position: 'absolute',
    // Para debug visual: cambia a 'rgba(0,255,0,0.25)' si quieres verlas.
    backgroundColor: 'transparent',
  },

  login2TopInput: {
    position: 'absolute',
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    paddingHorizontal: 6,
    paddingVertical: 0,
    paddingTop: 6,
    color: '#5c5c5c',
    fontSize: 18,
    outlineWidth: 0,
    outlineStyle: 'none',
    boxShadow: 'none',
  },

  recaptchaWebView: {
    width: 280,
    height: 74,
    backgroundColor: 'transparent',
    alignSelf: 'center',
  },

  captchaScreenBg: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#fff',
    position: 'relative',
  },

  captchaZone: {
    position: 'absolute',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },

  captchaZoneFill: {
    width: '100%',
    height: '100%',
  },

  captchaZoneImg: {
    width: '100%',
    height: '100%',
  },

  captchaStatusText: {
    position: 'absolute',
    top: '60%',
    alignSelf: 'center',
    fontSize: 12,
    color: '#333',
  },

  recaptchaInset: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },

  recaptchaWebPlaceholder: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 12,
  },

  captchaOkBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },

  captchaOkBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },

  kycScreen: {
    flex: 1,
    width: '100%',
    backgroundColor: '#fff',
  },

  mpHomeRoot: {
    flex: 1,
    width: '100%',
    backgroundColor: '#fff',
  },

  mpHomeImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },

  userScroll: {
    flex: 1,
    width: '100%',
  },

  userViewport: {
    flex: 1,
    width: '100%',
  },

  userScrollContent: {
    alignItems: 'center',
  },

  userScreenImage: {
    display: 'flex',
  },

  kycInnerCentered: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingBottom: 48,
  },

  kycMainText: {
    fontSize: 17,
    fontWeight: '500',
    color: '#000',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 28,
    maxWidth: 340,
  },

  kycSpinner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3.5,
    borderColor: '#3483FA',
    borderTopColor: 'transparent',
  },

  kycSpinnerMargin: {
    marginBottom: 12,
  },

  kycLoadingLabel: {
    fontSize: 15,
    color: '#333',
  },

  kycFaceRoot: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 24,
    backgroundColor: '#fff',
    overflow: 'visible',
  },

  kycFaceTextoWrap: {
    width: '100%',
    alignItems: 'center',
  },

  kycFaceTextoBanner: {
    width: '100%',
    maxWidth: 620,
    marginBottom: 10,
    alignSelf: 'center',
    flexShrink: 0,
    transform: [{ scale: 1.22 }],
  },

  /* Óvalo arriba; Continuar no empuja el óvalo al centro (va absolute abajo). */
  kycFaceBody: {
    flex: 1,
    width: '100%',
    position: 'relative',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 0,
    overflow: 'visible',
  },

  kycFaceEllipseShiftWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginTop: 0,
  },

  kycFaceEllipseScaleWrap: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },

  kycHoldStillPillStack: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -36,
    zIndex: 30,
    minHeight: 44,
    ...Platform.select({ android: { elevation: 8 } }),
  },

  kycHoldStillPillOverlayLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    alignItems: 'center',
  },

  kycHoldStillPillInner: {
    width: '100%',
    maxWidth: 320,
    paddingHorizontal: 12,
    alignItems: 'center',
  },

  kycHoldStillPill: {
    backgroundColor: 'rgba(28, 32, 36, 0.62)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    maxWidth: '96%',
  },

  kycHoldStillPillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.2,
  },

  kycFacetecInsideOval: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 10,
    alignItems: 'center',
    justifyContent: 'flex-end',
    zIndex: 2,
    ...Platform.select({ android: { elevation: 2 } }),
  },

  kycFacetecLogo: {
    width: 124,
    height: 34,
    // Fuerza blanco si el PNG sigue mostrándose oscuro (caché / asset) o si el archivo es plantilla monocroma.
    tintColor: '#FFFFFF',
  },

  kycFaceContinueWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 20,
    alignItems: 'center',
  },

  kycFaceEllipseFrame: {
    alignSelf: 'center',
    overflow: 'hidden',
    marginTop: 0,
  },

  kycFaceEllipseCircle: {
    position: 'absolute',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#8BB8F9',
    backgroundColor: '#d9d9d9',
  },

  kycFaceOvalClip: {
    flex: 1,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },

  kycFaceCamera: {
    flex: 1,
    width: '100%',
  },

  kycFaceOvalFallback: {
    flex: 1,
    width: '100%',
    backgroundColor: '#d9d9d9',
  },

  kycFaceContinue: {
    width: '72%',
    maxWidth: 248,
    marginTop: 0,
    alignSelf: 'center',
    backgroundColor: '#3483FA',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },

  kycFaceContinueText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },

  devMenuTrigger: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 48,
    height: 48,
    zIndex: 150,
    backgroundColor: 'transparent',
  },

  devMenuOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 300,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 24,
  },

  devMenuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },

  devMenuPanel: {
    width: '88%',
    maxWidth: 320,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    zIndex: 301,
    gap: 6,
  },

  devMenuTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    textAlign: 'center',
  },

  devMenuItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#f4f4f4',
  },

  devMenuItemText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#222',
  },

  devMenuClose: {
    marginTop: 6,
    paddingVertical: 10,
    alignItems: 'center',
  },

  devMenuCloseText: {
    fontSize: 13,
    color: '#888',
    fontWeight: '600',
  },

  login2ContinueHotspot: {
    position: 'absolute',
    backgroundColor: 'transparent',
  },

  calibrationPanel: {
    position: 'absolute',
    top: 14,
    right: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    maxWidth: 220,
    justifyContent: 'flex-end',
    zIndex: 20,
  },

  calibBtn: {
    backgroundColor: '#111',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },

  calibBtnActive: {
    backgroundColor: '#2e7d32',
  },

  calibBtnWarn: {
    backgroundColor: '#1565c0',
  },

  calibBtnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },

  calibrationBox: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#00E676',
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    zIndex: 30,
  },

  calibrationHandle: {
    position: 'absolute',
    right: -9,
    bottom: -9,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#00E676',
  },

  calibrationHint: {
    position: 'absolute',
    top: -22,
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  calibrationHintText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#00C853',
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },

  positionPreview: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#3483FA',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(52, 131, 250, 0.12)',
    justifyContent: 'center',
    paddingHorizontal: 6,
    zIndex: 25,
  },

  positionPreviewText: {
    color: '#5c5c5c',
    fontSize: 18,
    opacity: 0.55,
  },

  login2TopInputGhost: {
    opacity: 0.15,
  },

  positionToolWrap: {
    position: 'absolute',
    bottom: 20,
    left: 12,
    right: 12,
    alignItems: 'center',
    zIndex: 220,
  },

  positionToolPanel: {
    width: '100%',
    maxWidth: 430,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ddd',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },

  positionToolTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#222',
    marginBottom: 10,
    textAlign: 'center',
  },

  positionToolTargetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 12,
  },

  positionToolTargetBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#eee',
    borderWidth: 1,
    borderColor: '#ccc',
  },

  positionToolTargetBtnActive: {
    backgroundColor: '#e8f5e9',
    borderColor: '#00C853',
  },

  positionToolTargetBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#444',
  },

  positionToolTargetBtnTextActive: {
    color: '#1b5e20',
  },

  positionToolActions: {
    flexDirection: 'row',
    gap: 10,
  },

  positionToolBtnOk: {
    flex: 1,
    backgroundColor: '#00C853',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },

  positionToolBtnOkText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },

  positionToolBtnCancel: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },

  positionToolBtnCancelText: {
    color: '#555',
    fontSize: 14,
    fontWeight: '600',
  },

  positionToolBtnPressed: {
    opacity: 0.88,
  },

  positionSaveToast: {
    marginBottom: 8,
    backgroundColor: '#1b5e20',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },

  positionSaveToastText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});
