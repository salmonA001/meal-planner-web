'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

interface ExportData {
  user: any;
  meals: any[];
  logs: any[];
  meal_plans: any[];
  shopping_lists: any[];
  water_logs: any[];
  weight_logs: any[];
  exported_at: string;
}

export default function ExportPage() {
  const { user } = useAuth();
  const { show } = useToast();
  const [loading, setLoading] = useState(false);
  const [exported, setExported] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState('');

  const [options, setOptions] = useState({
    format: 'json' as 'json' | 'csv' | 'pdf',
    dateRange: {
      start: '',
      end: '',
    },
    include: {
      meals: true,
      logs: true,
      water: true,
      weight: true,
      meal_plans: true,
      shopping_lists: true,
    },
  });

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const monthAgo = new Date();
    monthAgo.setMonth(monthAgo.getMonth() - 1);
    setOptions(prev => ({
      ...prev,
      dateRange: {
        start: monthAgo.toISOString().split('T')[0],
        end: today,
      },
    }));
  }, []);

  const handleExport = async () => {
    setLoading(true);
    try {
      const response = await api<Blob>('/api/export', {
        method: 'POST',
        body: JSON.stringify(options),
      });

      // Create download link
      const blob = new Blob([JSON.stringify(response, null, 2)], { 
        type: options.format === 'json' ? 'application/json' : 'text/csv' 
      });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      
      const timestamp = new Date().toISOString().split('T')[0];
      const ext = options.format === 'json' ? 'json' : options.format === 'csv' ? 'csv' : 'html';
      const fname = `mealrandom-export-${timestamp}.${ext}`;
      setFilename(fname);
      setExported(true);
      
      show(`Export ready! (${options.format.toUpperCase()})`, 'success');
    } catch (error: any) {
      show(error?.message || 'Export failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!downloadUrl) return;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-text">Export Data</h1>
        <p className="text-muted">Download your data in various formats</p>
      </div>

      <div className="card space-y-6">
        {/* Format Selection */}
        <section>
          <h3 className="text-lg font-semibold mb-3">Format</h3>
          <div className="grid grid-cols-3 gap-3">
            {['json', 'csv', 'pdf'].map(f => (
              <Button
                key={f}
                variant={options.format === f ? 'primary' : 'secondary'}
                fullWidth
                onClick={() => setOptions({ ...options, format: f as any })}
              >
                {f.toUpperCase()}
              </Button>
            ))}
          </div>
          <p className="text-sm text-muted mt-2">
            {options.format === 'json' && 'Complete data with all fields'}
            {options.format === 'csv' && 'Spreadsheet-friendly, separate files per data type'}
            {options.format === 'pdf' && 'Human-readable report for printing'}
          </p>
        </section>

        {/* Date Range */}
        <section>
          <h3 className="text-lg font-semibold mb-3">Date Range</h3>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Date"
              type="date"
              value={options.dateRange.start}
              onChange={e => setOptions({ ...options, dateRange: { ...options.dateRange, start: e.target.value } })}
            />
            <Input
              label="End Date"
              type="date"
              value={options.dateRange.end}
              onChange={e => setOptions({ ...options, dateRange: { ...options.dateRange, end: e.target.value } })}
            />
          </div>
        </section>

        {/* Include Options */}
        <section>
          <h3 className="text-lg font-semibold mb-3">Include Data</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(options.include).map(([key, value]) => (
              <label key={key} className="flex items-center gap-2 p-3 bg-surfaceAlt rounded-lg cursor-pointer hover:bg-border/50 transition-colors">
                <input
                  type="checkbox"
                  checked={value}
                  onChange={e => setOptions({ ...options, include: { ...options.include, [key]: e.target.checked } })}
                  className="w-4 h-4 text-primary rounded border-border"
                />
                <span className="capitalize text-sm font-medium">{key.replace('_', ' ')}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Export Button */}
        <Button 
          fullWidth 
          size="lg"
          onClick={handleExport}
          loading={loading}
          className="pt-4 border-t border-border"
        >
          📥 Export Data
        </Button>

        {exported && (
          <div className="p-4 bg-success/10 border border-success/30 rounded-xl">
            <p className="font-medium text-success mb-2">Export Complete!</p>
            <p className="text-sm text-muted mb-3">{filename}</p>
            <div className="flex gap-2">
              <Button fullWidth onClick={handleDownload}>💾 Download File</Button>
              <Button variant="secondary" fullWidth onClick={() => setExported(false)}>Export Another</Button>
            </div>
          </div>
        )}

        {/* Info */}
        <div className="p-4 bg-surfaceAlt rounded-xl text-sm text-muted space-y-2">
          <h4 className="font-semibold text-text">What's included:</h4>
          <ul className="list-disc list-inside space-y-1">
            <li>Profile & preferences</li>
            <li>Food logs with calories & macros</li>
            <li>Weight tracking history</li>
            <li>Water intake records</li>
            <li>Meal plans & shopping lists</li>
            <li>Custom meals (if admin)</li>
          </ul>
        </div>
      </div>
    </div>
  );
}