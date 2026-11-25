import { describe, expect, it } from 'vitest';
import {
  barSeconds, barTicks, barsToFrames, clamp, clock, frameToX, framesToBars, framesToSeconds, rulerTicks, secondsToFrames, timecode, xToFrame,
} from '@src/engine/timing';

describe('clamp', () => {
  it('returns the value when it is inside the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it('pins values below the range to the lower bound', () => {
    expect(clamp(-3, 0, 10)).toBe(0);
  });

  it('pins values above the range to the upper bound', () => {
    expect(clamp(99, 0, 10)).toBe(10);
  });

  it('keeps the bounds themselves', () => {
    expect(clamp(0, 0, 10)).toBe(0);
    expect(clamp(10, 0, 10)).toBe(10);
  });

  it('works with a negative range', () => {
    expect(clamp(-50, -20, -10)).toBe(-20);
    expect(clamp(0, -20, -10)).toBe(-10);
  });
});

describe('frames and seconds', () => {
  it('converts frames to seconds at the given rate', () => {
    expect(framesToSeconds(90, 30)).toBe(3);
    expect(framesToSeconds(45, 30)).toBe(1.5);
  });

  it('gives zero seconds when the rate is zero or negative', () => {
    expect(framesToSeconds(90, 0)).toBe(0);
    expect(framesToSeconds(90, -30)).toBe(0);
  });

  it('converts seconds to whole frames by rounding', () => {
    expect(secondsToFrames(2, 30)).toBe(60);
    expect(secondsToFrames(0.51, 30)).toBe(15);
    expect(secondsToFrames(0.49, 30)).toBe(15);
    expect(secondsToFrames(1 / 60, 30)).toBe(1);
  });

  it('round trips whole frame counts', () => {
    for (const frames of [0, 1, 29, 30, 31, 450, 1800]) {
      expect(secondsToFrames(framesToSeconds(frames, 30), 30)).toBe(frames);
    }
  });
});

describe('timecode', () => {
  it('formats minutes, seconds and frames with two digits each', () => {
    expect(timecode(0, 30)).toBe('00:00:00');
    expect(timecode(95, 30)).toBe('00:03:05');
    expect(timecode(30 * 61 + 7, 30)).toBe('01:01:07');
  });

  it('carries the frame count into seconds at the rate boundary', () => {
    expect(timecode(29, 30)).toBe('00:00:29');
    expect(timecode(30, 30)).toBe('00:01:00');
  });

  it('treats negative frames as zero', () => {
    expect(timecode(-50, 30)).toBe('00:00:00');
  });

  it('rounds fractional frames', () => {
    expect(timecode(10.4, 30)).toBe('00:00:10');
    expect(timecode(10.6, 30)).toBe('00:00:11');
  });

  it('never divides by a rate below one', () => {
    expect(timecode(5, 0)).toBe('00:05:00');
    expect(timecode(5, -4)).toBe('00:05:00');
  });

  it('rounds a fractional rate', () => {
    expect(timecode(30, 29.97)).toBe('00:01:00');
  });

  it('grows past two digits of minutes without truncating', () => {
    expect(timecode(30 * 60 * 125, 30)).toBe('125:00:00');
  });
});

describe('clock', () => {
  it('shows minutes and seconds with one decimal', () => {
    expect(clock(0)).toBe('0:00.0');
    expect(clock(5)).toBe('0:05.0');
    expect(clock(12.5)).toBe('0:12.5');
  });

  it('rolls whole minutes over', () => {
    expect(clock(60)).toBe('1:00.0');
    expect(clock(125)).toBe('2:05.0');
  });

  it('treats negative seconds as zero', () => {
    expect(clock(-4)).toBe('0:00.0');
  });

  it('rolls a time that rounds up to a whole minute into the next minute', () => {
    expect(clock(59.96)).toBe('1:00.0');
    expect(clock(119.99)).toBe('2:00.0');
    expect(clock(59.94)).toBe('0:59.9');
  });
});

describe('bars', () => {
  it('gives the length of a four beat bar in seconds', () => {
    expect(barSeconds(120)).toBe(2);
    expect(barSeconds(60)).toBe(4);
  });

  it('honours the beats per bar', () => {
    expect(barSeconds(120, 3)).toBe(1.5);
    expect(barSeconds(120, 6)).toBe(3);
  });

  it('gives zero for a tempo of zero or less', () => {
    expect(barSeconds(0)).toBe(0);
    expect(barSeconds(-90)).toBe(0);
  });

  it('converts bars to frames', () => {
    expect(barsToFrames(2, 120, 30)).toBe(120);
    expect(barsToFrames(1, 90, 30)).toBe(80);
    expect(barsToFrames(0, 120, 30)).toBe(0);
  });

  it('converts bars to zero frames when the tempo is zero', () => {
    expect(barsToFrames(4, 0, 30)).toBe(0);
  });

  it('converts frames back to bars', () => {
    expect(framesToBars(120, 120, 30)).toBe(2);
    expect(framesToBars(30, 120, 30)).toBe(0.5);
  });

  it('gives zero bars when the tempo or rate gives no bar length', () => {
    expect(framesToBars(100, 0, 30)).toBe(0);
    expect(framesToBars(100, 120, 0)).toBe(0);
  });

  it('round trips whole bars', () => {
    for (const bars of [1, 2, 4, 8]) {
      expect(framesToBars(barsToFrames(bars, 100, 30), 100, 30)).toBeCloseTo(bars, 6);
    }
  });
});

describe('frame and pixel mapping', () => {
  it('maps a frame to an x position from the origin', () => {
    expect(frameToX(10, 2)).toBe(20);
    expect(frameToX(10, 2, 100)).toBe(120);
    expect(frameToX(0, 5, 40)).toBe(40);
  });

  it('maps an x position back to the nearest frame', () => {
    expect(xToFrame(20, 2)).toBe(10);
    expect(xToFrame(121, 2, 100)).toBe(11);
    expect(xToFrame(100, 2, 100)).toBe(0);
  });

  it('maps positions left of the origin to negative frames', () => {
    expect(xToFrame(80, 2, 100)).toBe(-10);
  });

  it('returns frame zero when the scale is not positive', () => {
    expect(xToFrame(500, 0)).toBe(0);
    expect(xToFrame(500, -2)).toBe(0);
  });

  it('round trips a frame through x and back', () => {
    for (const frame of [0, 1, 17, 240, 1799]) {
      expect(xToFrame(frameToX(frame, 3.5, 12), 3.5, 12)).toBe(frame);
    }
  });
});

describe('rulerTicks', () => {
  it('picks the smallest step that keeps ticks the minimum gap apart', () => {
    const ticks = rulerTicks(300, 30, 100);
    expect(ticks.map((t) => t.frame)).toEqual([0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300]);
  });

  it('uses half second steps when there is room', () => {
    const ticks = rulerTicks(90, 30, 200);
    expect(ticks.map((t) => t.frame)).toEqual([0, 15, 30, 45, 60, 75, 90]);
  });

  it('widens the step as the scale shrinks', () => {
    const ticks = rulerTicks(30 * 60, 30, 10);
    expect(ticks.map((t) => t.frame / 30)).toEqual([0, 10, 20, 30, 40, 50, 60]);
  });

  it('falls back to the largest step when nothing is wide enough', () => {
    const ticks = rulerTicks(30 * 300, 30, 0.1);
    expect(ticks.map((t) => t.frame / 30)).toEqual([0, 120, 240]);
  });

  it('honours a custom minimum gap', () => {
    const ticks = rulerTicks(300, 30, 100, 150);
    expect(ticks.map((t) => t.frame / 30)).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it('marks every second step as major at whole second steps', () => {
    const ticks = rulerTicks(300, 30, 100);
    expect(ticks.filter((t) => t.major).map((t) => t.frame / 30)).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it('never marks a half second tick as major', () => {
    const ticks = rulerTicks(90, 30, 200);
    expect(ticks.filter((t) => t.major).map((t) => t.frame / 30)).toEqual([0, 1, 2, 3]);
    expect(ticks.find((t) => t.frame === 15)?.major).toBe(false);
  });

  it('labels each tick with its clock time', () => {
    const ticks = rulerTicks(150, 30, 100);
    expect(ticks.map((t) => t.label)).toEqual(['0:00.0', '0:01.0', '0:02.0', '0:03.0', '0:04.0', '0:05.0']);
  });

  it('includes the end of the timeline when it lands on a tick', () => {
    const ticks = rulerTicks(60, 30, 100);
    expect(ticks[ticks.length - 1].frame).toBe(60);
  });

  it('gives a single tick for an empty timeline', () => {
    expect(rulerTicks(0, 30, 100)).toEqual([{ frame: 0, major: true, label: '0:00.0' }]);
  });

  it('gives no ticks when the frame rate is zero or negative', () => {
    expect(rulerTicks(300, 0, 100)).toEqual([]);
    expect(rulerTicks(300, -30, 100)).toEqual([]);
  });

  it('keeps frames increasing', () => {
    const frames = rulerTicks(900, 24, 37).map((t) => t.frame);
    expect(frames).toEqual([...frames].sort((a, b) => a - b));
    expect(new Set(frames).size).toBe(frames.length);
  });
});

describe('barTicks', () => {
  it('lists the bar starts from frame zero', () => {
    expect(barTicks(180, 120, 30)).toEqual([0, 60, 120, 180]);
  });

  it('stops before a bar that would pass the end', () => {
    expect(barTicks(150, 120, 30)).toEqual([0, 60, 120]);
  });

  it('rounds fractional bar positions', () => {
    expect(barTicks(100, 90, 30)).toEqual([0, 80]);
  });

  it('gives only the first bar for a zero length timeline', () => {
    expect(barTicks(0, 120, 30)).toEqual([0]);
  });

  it('gives nothing when the tempo or rate gives no bar length', () => {
    expect(barTicks(300, 0, 30)).toEqual([]);
    expect(barTicks(300, 120, 0)).toEqual([]);
    expect(barTicks(300, -120, 30)).toEqual([]);
  });
});
