import { ArrowRight, Camera, Image as ImageIcon, RotateCcw, Smile, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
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

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read photo.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read photo.'));
    reader.readAsDataURL(file);
  });
}

export function DualCameraModal({
  visible,
  onClose,
  onCancel,
  onCapture,
  confirmLabel = 'Pick Drink',
}: DualCameraModalProps) {
  const [backUri, setBackUri] = useState<string | null>(null);
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const backInputRef = useRef<HTMLInputElement | null>(null);
  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (visible) {
      setBackUri(null);
      setFrontUri(null);
      setError(null);
    }
  }, [visible]);

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'back' | 'front'
  ) => {
    const file = e.target.files?.[0];
    // Reset so picking the same file again triggers onChange
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (target === 'back') {
        setBackUri(dataUrl);
      } else {
        setFrontUri(dataUrl);
      }
    } catch {
      setError('Could not load that photo — try another one.');
    }
  };

  const handleConfirm = () => {
    onCapture({ backUri, frontUri });
    onClose();
  };

  const hasPhotos = Boolean(backUri || frontUri);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onCancel ?? onClose}
    >
      <SafeAreaView style={styles.root}>
        {/* Hidden HTML file inputs for mobile Safari/Chrome camera & library */}
        <input
          ref={backInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={(e) => handleFileChange(e, 'back')}
        />
        <input
          ref={frontInputRef}
          type="file"
          accept="image/*"
          capture="user"
          style={{ display: 'none' }}
          onChange={(e) => handleFileChange(e, 'front')}
        />
        <input
          ref={libraryInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => handleFileChange(e, backUri ? 'front' : 'back')}
        />

        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={onCancel ?? onClose}
            style={styles.iconBtn}
            hitSlop={8}
            accessibilityLabel="Close camera"
          >
            <X size={20} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.topTitle}>
            {hasPhotos ? 'Looking good!' : 'Snap your pour'}
          </Text>
          {hasPhotos ? (
            <Pressable
              onPress={() => {
                setBackUri(null);
                setFrontUri(null);
                setError(null);
              }}
              style={styles.iconBtn}
              hitSlop={8}
              accessibilityLabel="Reset photos"
            >
              <RotateCcw size={18} color="#FFFFFF" />
            </Pressable>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {hasPhotos ? (
            <View style={styles.previewWrap}>
              <DualPhotoView
                backPhotoUri={backUri}
                frontPhotoUri={frontUri}
                allowDownload={false}
              />
              <View style={styles.secondaryRow}>
                <Pressable
                  onPress={() => backInputRef.current?.click()}
                  style={styles.secondaryBtn}
                >
                  <Camera size={16} color="#FFFFFF" />
                  <Text style={styles.secondaryBtnText}>
                    {backUri ? 'Retake Drink' : 'Snap Drink'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => frontInputRef.current?.click()}
                  style={styles.secondaryBtn}
                >
                  <Smile size={16} color="#FFFFFF" />
                  <Text style={styles.secondaryBtnText}>
                    {frontUri ? 'Retake Selfie' : '+ Add Selfie'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.cameraIconCircle}>
                <Camera size={32} color="#F59E0B" />
              </View>
              <Text style={styles.emptyTitle}>Dual-style pour photo</Text>
              <Text style={styles.emptySub}>
                Snap your drink first, then add an optional selfie for the picture-in-picture overlay.
              </Text>

              <Pressable
                onPress={() => backInputRef.current?.click()}
                style={styles.primaryCaptureBtn}
              >
                <Camera size={18} color="#111113" strokeWidth={2.4} />
                <Text style={styles.primaryCaptureText}>Snap Drink Photo</Text>
              </Pressable>

              <View style={styles.secondaryRow}>
                <Pressable
                  onPress={() => frontInputRef.current?.click()}
                  style={styles.secondaryBtn}
                >
                  <Smile size={16} color="#FFFFFF" />
                  <Text style={styles.secondaryBtnText}>Snap Selfie</Text>
                </Pressable>
                <Pressable
                  onPress={() => libraryInputRef.current?.click()}
                  style={styles.secondaryBtn}
                >
                  <ImageIcon size={16} color="#FFFFFF" />
                  <Text style={styles.secondaryBtnText}>Photo Library</Text>
                </Pressable>
              </View>
            </View>
          )}

          {error && <Text style={styles.errorText}>{error}</Text>}
        </ScrollView>

        {/* Bottom CTA */}
        <View style={styles.footer}>
          {hasPhotos ? (
            <Pressable onPress={handleConfirm} style={styles.confirmBtn}>
              <Text style={styles.confirmBtnText}>{confirmLabel}</Text>
              <ArrowRight size={18} color="#111113" strokeWidth={2.5} />
            </Pressable>
          ) : (
            <Pressable onPress={onClose} style={styles.skipBtn}>
              <Text style={styles.skipBtnText}>Skip photo for now</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A0A0C',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  body: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
    gap: 16,
  },
  previewWrap: {
    gap: 14,
  },
  emptyCard: {
    backgroundColor: '#16161A',
    borderColor: '#27272A',
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  cameraIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  emptySub: {
    color: '#A1A1AA',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  primaryCaptureBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F59E0B',
    paddingVertical: 15,
    borderRadius: 16,
    marginTop: 4,
  },
  primaryCaptureText: {
    color: '#111113',
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#222228',
    borderColor: '#32323A',
    borderWidth: 1,
    paddingVertical: 12,
    borderRadius: 14,
  },
  secondaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  errorText: {
    color: '#F87171',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F59E0B',
    paddingVertical: 16,
    borderRadius: 16,
  },
  confirmBtnText: {
    color: '#111113',
    fontSize: 16,
    fontWeight: '800',
  },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  skipBtnText: {
    color: '#A1A1AA',
    fontSize: 14,
    fontWeight: '600',
  },
});
