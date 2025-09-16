import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { createChart, ColorType, CandlestickSeries } from 'lightweight-charts';
import type { CandlestickData, Time } from 'lightweight-charts';

// Use any types to bypass TypeScript issue - runtime works correctly
type ChartApi = any;
type CandleSeries = any;

interface TradingViewChartProps {
  data: CandlestickData<Time>[];
  symbol: string;
  className?: string;
}

export interface TradingViewChartRef {
  updateData: (newData: CandlestickData<Time>[]) => void;
  addData: (data: CandlestickData<Time>) => void;
}

const TradingViewChart = forwardRef<TradingViewChartRef, TradingViewChartProps>(
  ({ data, symbol, className = "" }, ref) => {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<ChartApi | null>(null);
    const seriesRef = useRef<CandleSeries | null>(null);

    useImperativeHandle(ref, () => ({
      updateData: (newData: CandlestickData<Time>[]) => {
        if (seriesRef.current) {
          seriesRef.current.setData(newData);
        }
      },
      addData: (newDataPoint: CandlestickData<Time>) => {
        if (seriesRef.current) {
          seriesRef.current.update(newDataPoint);
        }
      }
    }));

    useEffect(() => {
      if (!chartContainerRef.current) return;

      // Create chart
      const chart = createChart(chartContainerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: 'transparent' },
          textColor: 'rgb(120, 113, 108)', // text-muted-foreground
        },
        grid: {
          vertLines: {
            color: 'rgb(39, 39, 42)', // border color
          },
          horzLines: {
            color: 'rgb(39, 39, 42)', // border color
          },
        },
        crosshair: {
          mode: 1,
        },
        rightPriceScale: {
          borderColor: 'rgb(39, 39, 42)',
        },
        timeScale: {
          borderColor: 'rgb(39, 39, 42)',
          timeVisible: true,
          secondsVisible: false,
        },
        width: chartContainerRef.current.clientWidth,
        height: 400,
      });

      // Create candlestick series
      const candlestickSeries = chart.addSeries(CandlestickSeries, {
        upColor: 'rgb(34, 197, 94)', // green-500
        downColor: 'rgb(239, 68, 68)', // red-500
        borderVisible: false,
        wickUpColor: 'rgb(34, 197, 94)',
        wickDownColor: 'rgb(239, 68, 68)',
      });

      // Set data
      candlestickSeries.setData(data);

      // Store references
      chartRef.current = chart;
      seriesRef.current = candlestickSeries;

      // Handle resize
      const handleResize = () => {
        if (chartContainerRef.current && chart) {
          chart.applyOptions({
            width: chartContainerRef.current.clientWidth,
          });
        }
      };

      window.addEventListener('resize', handleResize);

      // Cleanup
      return () => {
        window.removeEventListener('resize', handleResize);
        if (chart) {
          chart.remove();
        }
        chartRef.current = null;
        seriesRef.current = null;
      };
    }, []);

    // Update data when prop changes
    useEffect(() => {
      if (seriesRef.current && data.length > 0) {
        seriesRef.current.setData(data);
      }
    }, [data]);

    return <div ref={chartContainerRef} className={className} />;
  }
);

TradingViewChart.displayName = 'TradingViewChart';

export default TradingViewChart;