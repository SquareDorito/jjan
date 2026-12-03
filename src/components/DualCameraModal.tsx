import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { ArrowRight, Check, RefreshCw, RotateCcw, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DualPhotoView } from '@/components/DualPhotoView';

interface DualCameraModalProps {
  visible: boolean;
  onClose: () => void;
  onCancel?: () => void;
  onCapture: (photos: { backUri: string | null; frontUri: string | null }) => void;
  confirmLabel?: string;
}

type CaptureStage = 'ready' | 'capturing_first' | 'capturing_second' | 'preview';

export function DualCameraModal({
  visible,
  onClose,
  onCancel,
  onCapture,
  confirmLabel = 'Pick Drink',
}: DualCameraModalProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [facing, setFacing] = useState<CameraType>('back');
  const [stage, setStage] = useState<CaptureStage>('ready');
  const [backUri, setBackUri] = useState<string | null>(null);
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [statusLabel, setStatusLabel] = useState('Snap your drink');

  useEffect(() => {
    if (visible) {
      setFacing('back');
      setStage('ready');
      setBackUri(null);
      setFrontUri(null);
      setStatusLabel('Snap your drink');
    }
  }, [visible]);

  const handleReset = () => {
    setBackUri(null);
    setFrontUri(null);
    setFacing('back');
    setStage('ready');
    setStatusLabel('Snap your drink');
  };

  const handleShutter = async () => {
    if (!cameraRef.current || stage !== 'ready') return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setStage('capturing_first');
      const firstPhoto = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        skipProcessing: false,
      });

      const firstFacing = facing;
      if (firstFacing === 'back') {
        setBackUri(firstPhoto?.uri ?? null);
      } else {
        setFrontUri(firstPhoto?.uri ?? null);
      }

      // Flip camera for the BeReal-style second shot
      const secondFacing: CameraType = firstFacing === 'back' ? 'front' : 'back';
      setFacing(secondFacing);
      setStage('capturing_second');
      setStatusLabel(secondFacing === 'front' ? 'Hold still — selfie!' : 'Flipping to back camera...');

      // Give the camera hardware a moment to switch lenses smoothly
      setTimeout(async () => {
        try {
          if (!cameraRef.current) {
            setStage('preview');
            return;
          }
          const secondPhoto = await cameraRef.current.takePictureAsync({
            quality: 0.85,
            skipProcessing: false,
          });
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          if (secondFacing === 'front') {
            setFrontUri(secondPhoto?.uri ?? null);
          } else {
            setBackUri(secondPhoto?.uri ?? null);
          }
        } catch {
          // If second shot fails on a simulator or single-camera device, keep the first shot
        } finally {
          setStage('preview');
        }
      }, 900);
    } catch {
      setStage('ready');
    }
  };

  const handleConfirm = () => {
    onCapture({ backUri, frontUri });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onCancel ?? onClose}
    >
      <SafeAreaView style={styles.root}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable onPress={onCancel ?? onClose} style={styles.iconBtn} hitSlop={10}>
            <X color="#FFFFFF" size={24} />
          </Pressable>
          <Text style={styles.title}>
            {stage === 'preview' ? 'Looking Good!' : 'Snap Your Jjan!'}
          </Text>
          {stage !== 'preview' ? (
            <Pressable onPress={onClose} style={styles.skipBtn} hitSlop={10}>
              <Text style={styles.skipBtnText}>Skip</Text>
            </Pressable>
          ) : (
            <View style={styles.iconBtn} />
          )}
        </View>

        {!permission?.granted ? (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionTitle}>Show us the pour!</Text>
            <Text style={styles.permissionDesc}>
              Jjan! snaps a quick back + front photo so friends see your drink and your face.
            </Text>
            <Pressable style={styles.permissionPrimaryBtn} onPress={requestPermission}>
              <Text style={styles.primaryBtnText}>Allow Camera</Text>
            </Pressable>
            <Pressable style={styles.permissionSkipBtn} onPress={onClose}>
              <Text style={styles.permissionSkipText}>Skip photo for now</Text>
            </Pressable>
          </View>
        ) : stage === 'preview' ? (
          <View style={styles.previewWrap}>
            <DualPhotoView backPhotoUri={backUri} frontPhotoUri={frontUri} />
            <Text style={styles.previewHint}>Tap the corner photo to swap views</Text>
            <View style={styles.previewActions}>
              <Pressable style={styles.secondaryBtn} onPress={handleReset}>
                <RotateCcw color="#FFFFFF" size={18} />
                <Text style={styles.secondaryBtnText}>Retake</Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={handleConfirm}>
                <Text style={styles.primaryBtnText}>{confirmLabel}</Text>
                {confirmLabel === 'Use Photo' ? (
                  <Check color="#09090B" size={18} />
                ) : (
                  <ArrowRight color="#09090B" size={18} />
                )}
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.cameraWrap}>
            <View style={styles.viewfinder}>
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing={facing}
              />
              {stage === 'capturing_second' && (
                <View style={styles.countdownOverlay}>
                  <ActivityIndicator color="#FFFFFF" size="large" />
                  <Text style={styles.countdownText}>{statusLabel}</Text>
                </View>
              )}
            </View>

            <Text style={styles.helperText}>
              {stage === 'ready'
                ? 'Snaps your drink first, then flips for your selfie'
                : statusLabel}
            </Text>

            <View style={styles.controls}>
              <View style={styles.controlSpacer} />
              <Pressable
                onPress={handleShutter}
                disabled={stage !== 'ready'}
                style={({ pressed }) => [
                  styles.shutterOuter,
                  pressed && { transform: [{ scale: 0.94 }] },
                  stage !== 'ready' && { opacity: 0.5 },
                ]}
              >
                <View style={styles.shutterInner} />
              </Pressable>
              <Pressable
                style={styles.flipBtn}
                disabled={stage !== 'ready'}
                onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
              >
                <RefreshCw color="#FFFFFF" size={22} />
              </Pressable>
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#09090B',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconBtn: {
    width: 44,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    minWidth: 44,
    height: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  skipBtnText: {
    color: '#A1A1AA',
    fontSize: 15,
    fontWeight: '600',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 14,
  },
  permissionTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  permissionDesc: {
    color: '#A1A1AA',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  permissionPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F59E0B',
    paddingVertical: 15,
    paddingHorizontal: 28,
    borderRadius: 14,
    marginTop: 6,
  },
  permissionSkipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  permissionSkipText: {
    color: '#A1A1AA',
    fontSize: 14,
    fontWeight: '600',
  },
  cameraWrap: {
    flex: 1,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  viewfinder: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#18181B',
  },
  countdownOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  countdownText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  helperText: {
    color: '#A1A1AA',
    fontSize: 13,
    textAlign: 'center',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  controlSpacer: {
    width: 48,
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
  },
  flipBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewWrap: {
    flex: 1,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  previewHint: {
    color: '#A1A1AA',
    fontSize: 13,
    textAlign: 'center',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F59E0B',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  primaryBtnText: {
    color: '#09090B',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#27272A',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  secondaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
