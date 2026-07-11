'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, barcodeApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { MealInput } from '@/lib/types';

export default function BarcodeScannerPage() {
  const { user } = useAuth();
  const { show } = useToast();
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState('');
  const [saving, setSaving] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setScanning(true);
      }
    } catch (err) {
      setError('Camera access denied. Please enable camera permissions or enter barcode manually.');
      console.error('Camera error:', err);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  const scanBarcode = async () => {
    if (!videoRef.current || !scanning) return;

    const canvas = document.createElement('canvas');
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(video, 0, 0);

    try {
      // Try BarcodeDetector API (Chrome)
      if ('BarcodeDetector' in window) {
        const detector = new (window as any).BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'] });
        const barcodes = await detector.detect(canvas);
        if (barcodes.length > 0) {
          await lookupBarcode(barcodes[0].rawValue);
          return;
        }
      }

      // Fallback: Manual entry or try ZXing (would need import)
      setError('Could not detect barcode. Try manual entry below.');
    } catch (err) {
      console.error('Scan error:', err);
      setError('Scan failed. Try manual entry.');
    }
  };

  const lookupBarcode = async (barcode: string) => {
    setError(null);
    try {
      const product = await barcodeApi.get(barcode);
      setResult(product);
      stopCamera();
      show('Product found!', 'success');
    } catch (err: any) {
      setError(err?.message || 'Product not found in database');
      setResult(null);
    }
  };

  const handleManualLookup = async () => {
    if (!manualBarcode.trim()) {
      setError('Please enter a barcode');
      return;
    }
    await lookupBarcode(manualBarcode.trim());
  };

  const handleSaveAsMeal = async () => {
    if (!result || !user) return;
    setSaving(true);
    try {
      const mealData: MealInput = {
        name: result.product_name,
        description: `Imported from barcode: ${result.brand || 'Unknown brand'}`,
        image_url: result.image_url,
        calories: result.nutrition.calories_per_100g || 0,
        fat_g: result.nutrition.fat_per_100g || 0,
        protein_g: result.nutrition.protein_per_100g || 0,
        carbs_g: result.nutrition.carbs_per_100g || 0,
        keywords: { countries: [], cooking_methods: [], carbs: [], protein: [] },
        dietary_tags: result.labels.filter((l: string) => ['vegetarian', 'vegan', 'gluten-free', 'dairy-free'].includes(l.toLowerCase())),
        allergens: result.allergens.map((a: string) => a.toLowerCase()),
        low_fat: (result.nutrition.fat_per_100g || 100) < 3,
      };

      await api('/api/meals', {
        method: 'POST',
        body: JSON.stringify(mealData),
      });
      show('Meal saved!', 'success');
    } catch (err: any) {
      show(err?.message || 'Failed to save meal', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-text">Barcode Scanner</h1>
        <p className="text-muted">Scan product barcodes to get nutrition info</p>
      </div>

      {/* Camera View */}
      <div className="card p-4">
        <div className="relative aspect-video bg-black rounded-xl overflow-hidden">
          {scanning && videoRef.current ? (
            <>
              <video 
                ref={videoRef} 
                className="w-full h-full object-cover" 
                playsInline 
                muted
              />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-3/4 h-24 border-2 border-white/50 rounded-lg shadow-lg" />
                <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white text-center">
                  <p className="text-sm opacity-80">Position barcode in frame</p>
                  <p className="text-xs opacity-60">Tap to scan</p>
                </div>
              </div>
            </>
          ) : (
            <div className="w-full h-64 flex flex-col items-center justify-center bg-surfaceAlt rounded-xl border-2 border-dashed border-border">
              <div className="text-6xl mb-2">📷</div>
              <p className="text-muted">Camera off</p>
              <Button onClick={startCamera} className="mt-3" disabled={scanning}>
                Start Camera
              </Button>
            </div>
          )}
          
          {scanning && (
            <Button 
              variant="secondary" 
              fullWidth 
              className="mt-3"
              onClick={scanBarcode}
            >
              🔍 Scan Barcode
            </Button>
          )}
          
          {!scanning && (
            <Button variant="ghost" fullWidth className="mt-2" onClick={startCamera}>
              Turn on Camera
            </Button>
          )}
        </div>

        {error && (
          <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-danger text-sm">
            {error}
          </div>
        )}

      {/* Manual Entry */}
      <div className="card p-4">
        <h3 className="font-semibold mb-3">Or Enter Manually</h3>
        <div className="flex gap-2">
          <Input
            label="Barcode"
            value={manualBarcode}
            onChange={e => setManualBarcode(e.target.value)}
            placeholder="Enter barcode (EAN-13, UPC, etc.)"
            type="text"
          />
          <Button onClick={handleManualLookup} className="w-auto">
            Lookup
          </Button>
        </div>
      </div>

      {/* Result */}
      {result && (
        <div className="card p-4 space-y-4">
          <h2 className="text-xl font-bold">Product Found</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="font-medium">{result.product_name}</p>
              <p className="text-sm text-muted">{result.brand}</p>
              {result.image_url && (
                <img src={result.image_url} alt={result.product_name} className="mt-2 max-h-32 rounded-lg" />
              )}
            </div>
            <div>
              <p className="text-sm text-muted">Barcode: {result.barcode}</p>
              <p className="text-sm text-muted">Serving: {result.serving_size || '100g'}</p>
              {result.nutri_score && (
                <Chip variant="primary" className="mt-1 capitalize">Nutri-Score: {result.nutri_score.toUpperCase()}</Chip>
              )}
              {result.nova_group && (
                <Chip variant="secondary" className="mt-1">NOVA Group: {result.nova_group}</Chip>
              )}
            </div>
          </div>

          {/* Nutrition */}
          <div className="p-4 bg-surfaceAlt rounded-xl">
            <h3 className="font-semibold mb-3">Nutrition (per 100g)</h3>
            <div className="grid grid-cols-4 gap-3 text-center">
              <div className="p-3 bg-surface rounded-lg">
                <div className="text-2xl font-bold text-primary">{result.nutrition.calories_per_100g || 0}</div>
                <div className="text-xs text-muted">Calories (kcal)</div>
              </div>
              <div className="p-3 bg-surface rounded-lg">
                <div className="text-2xl font-bold text-success">{result.nutrition.protein_per_100g || 0}g</div>
                <div className="text-xs text-muted">Protein</div>
              </div>
              <div className="p-3 bg-surface rounded-lg">
                <div className="text-2xl font-bold text-warning">{result.nutrition.carbs_per_100g || 0}g</div>
                <div className="text-xs text-muted">Carbs</div>
              </div>
              <div className="p-3 bg-surface rounded-lg">
                <div className="text-2xl font-bold text-danger">{result.nutrition.fat_per_100g || 0}g</div>
                <div className="text-xs text-muted">Fat</div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3 text-center mt-3 pt-3 border-t border-border">
              <div className="p-2 bg-surface rounded-lg">
                <div className="text-lg font-bold">{result.nutrition.fiber_per_100g || 0}g</div>
                <div className="text-xs text-muted">Fiber</div>
              </div>
              <div className="p-2 bg-surface rounded-lg">
                <div className="text-lg font-bold">{result.nutrition.sugar_per_100g || 0}g</div>
                <div className="text-xs text-muted">Sugar</div>
              </div>
              <div className="p-2 bg-surface rounded-lg">
                <div className="text-lg font-bold">{result.nutrition.sodium_per_100g || 0}mg</div>
                <div className="text-xs text-muted">Sodium</div>
              </div>
              <div className="p-2 bg-surface rounded-lg">
                <div className="text-lg font-bold">{result.nutrition.salt_per_100g || 0}g</div>
                <div className="text-xs text-muted">Salt</div>
              </div>
            </div>
          </div>

          {/* Tags */}
          {(result.labels.length || result.allergens.length) && (
            <div className="space-y-2">
              {result.labels.length && (
                <div>
                  <h4 className="font-medium text-sm text-muted mb-2">Labels</h4>
                  <div className="flex flex-wrap gap-2">
                    {result.labels.map((label: string) => (
                      <Chip key={label} variant="ghost" className="capitalize">{label}</Chip>
                    ))}
                  </div>
                </div>
              )}
              {result.allergens.length && (
                <div>
                  <h4 className="font-medium text-sm text-muted mb-2">Allergens</h4>
                  <div className="flex flex-wrap gap-2">
                    {result.allergens.map((allergen: string) => (
                      <Chip key={allergen} variant="ghost" className="text-danger capitalize">{allergen}</Chip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2 border-t border-border">
            <Button fullWidth onClick={handleSaveAsMeal} loading={saving} disabled={saving || user?.is_admin !== true}>
              {user?.is_admin ? '💾 Save as Meal (Admin)' : '💾 Save as Meal'}
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setResult(null)}>
              Scan Another
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}