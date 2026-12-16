"""Deterministic technical indicators and trading strategies.

All calculations are pure Python/NumPy/Pandas. No LLM involvement in signal generation.
Strategies preserved from the mock trading definitions:
- Momentum Rider: 12/26 EMA crossover with volume confirmation
- Mean Reversion: Bollinger Band + RSI exhaustion
- Breakout Scanner: Range breakout with ATR-based risk sizing
- Trend Following: EMA trend filter + ADX
"""

import numpy as np
import pandas as pd
from typing import Optional, Tuple, Dict, Any


class Indicators:
    """Collection of deterministic technical indicators."""

    @staticmethod
    def ema(series: pd.Series, period: int) -> pd.Series:
        return series.ewm(span=period, adjust=False).mean()

    @staticmethod
    def sma(series: pd.Series, period: int) -> pd.Series:
        return series.rolling(window=period).mean()

    @staticmethod
    def rsi(series: pd.Series, period: int = 14) -> pd.Series:
        delta = series.diff()
        gain = delta.clip(lower=0)
        loss = -delta.clip(upper=0)
        avg_gain = gain.rolling(window=period).mean()
        avg_loss = loss.rolling(window=period).mean()
        rs = avg_gain / avg_loss.replace(0, np.nan)
        rsi = 100 - (100 / (1 + rs))
        return rsi.fillna(50)

    @staticmethod
    def bollinger_bands(
        series: pd.Series, period: int = 20, std_dev: float = 2.0
    ) -> Tuple[pd.Series, pd.Series, pd.Series]:
        middle = series.rolling(window=period).mean()
        std = series.rolling(window=period).std()
        upper = middle + (std * std_dev)
        lower = middle - (std * std_dev)
        return upper, middle, lower

    @staticmethod
    def macd(
        series: pd.Series, fast: int = 12, slow: int = 26, signal: int = 9
    ) -> Tuple[pd.Series, pd.Series, pd.Series]:
        ema_fast = Indicators.ema(series, fast)
        ema_slow = Indicators.ema(series, slow)
        macd_line = ema_fast - ema_slow
        signal_line = Indicators.ema(macd_line, signal)
        histogram = macd_line - signal_line
        return macd_line, signal_line, histogram

    @staticmethod
    def atr(df: pd.DataFrame, period: int = 14) -> pd.Series:
        high_low = df["high"] - df["low"]
        high_close = np.abs(df["high"] - df["close"].shift())
        low_close = np.abs(df["low"] - df["close"].shift())
        ranges = pd.concat([high_low, high_close, low_close], axis=1)
        true_range = np.max(ranges, axis=1)
        return true_range.rolling(window=period).mean()

    @staticmethod
    def adx(df: pd.DataFrame, period: int = 14) -> pd.Series:
        high_diff = df["high"].diff()
        low_diff = df["low"].diff()
        plus_dm = np.where((high_diff > low_diff) & (high_diff > 0), high_diff, 0.0)
        minus_dm = np.where((low_diff > high_diff) & (low_diff > 0), low_diff, 0.0)
        atr = Indicators.atr(df, period)
        plus_di = 100 * pd.Series(plus_dm, index=df.index).rolling(window=period).mean() / atr
        minus_di = 100 * pd.Series(minus_dm, index=df.index).rolling(window=period).mean() / atr
        dx = 100 * np.abs(plus_di - minus_di) / (plus_di + minus_di).replace(0, np.nan)
        adx = dx.rolling(window=period).mean()
        return adx.fillna(0)

    @staticmethod
    def volume_sma(volume: pd.Series, period: int = 20) -> pd.Series:
        return volume.rolling(window=period).mean()


class Signal:
    """Trading signal result."""

    def __init__(
        self,
        symbol: str,
        signal_type: str,  # BUY, SELL, HOLD
        strategy_name: str,
        price: float,
        confidence: float = 0.0,
        stop_loss: Optional[float] = None,
        take_profit: Optional[float] = None,
        quantity_suggested: Optional[float] = None,
        risk_score: float = 0.0,
        reasoning: Optional[str] = None,
    ):
        self.symbol = symbol
        self.signal_type = signal_type
        self.strategy_name = strategy_name
        self.price = price
        self.confidence = confidence
        self.stop_loss = stop_loss
        self.take_profit = take_profit
        self.quantity_suggested = quantity_suggested
        self.risk_score = risk_score
        self.reasoning = reasoning


class Strategies:
    """Deterministic trading strategies."""

    def __init__(self, risk_pct: float = 0.015):
        self.risk_pct = risk_pct

    def momentum_ema_crossover(
        self,
        df: pd.DataFrame,
        symbol: str,
        fast_period: int = 12,
        slow_period: int = 26,
    ) -> Signal:
        """EMA Crossover with volume confirmation (Momentum Rider).
        Entry: Fast EMA crosses above Slow EMA with volume > avg volume.
        Exit: Fast EMA crosses below Slow EMA.
        """
        if len(df) < slow_period + 5:
            return Signal(symbol, "HOLD", "Momentum EMA Crossover", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        volume = df["volume"]

        ema_fast = Indicators.ema(close, fast_period)
        ema_slow = Indicators.ema(close, slow_period)
        vol_sma = Indicators.volume_sma(volume, 20)

        current_price = float(close.iloc[-1])
        prev_fast = float(ema_fast.iloc[-2])
        prev_slow = float(ema_slow.iloc[-2])
        curr_fast = float(ema_fast.iloc[-1])
        curr_slow = float(ema_slow.iloc[-1])
        curr_volume = float(volume.iloc[-1])
        avg_volume = float(vol_sma.iloc[-1]) if not np.isnan(vol_sma.iloc[-1]) else curr_volume

        # Crossover detection
        bullish_cross = prev_fast <= prev_slow and curr_fast > curr_slow
        bearish_cross = prev_fast >= prev_slow and curr_fast < curr_slow
        volume_confirmed = curr_volume > avg_volume * 1.2

        if bullish_cross and volume_confirmed:
            stop_loss = current_price * 0.98
            take_profit = current_price * 1.04
            return Signal(
                symbol, "BUY", "Momentum EMA Crossover", current_price,
                confidence=0.75, stop_loss=stop_loss, take_profit=take_profit,
                reasoning="Fast EMA crossed above slow EMA with volume confirmation",
            )
        if bearish_cross:
            return Signal(
                symbol, "SELL", "Momentum EMA Crossover", current_price,
                confidence=0.70, stop_loss=None, take_profit=None,
                reasoning="Fast EMA crossed below slow EMA",
            )
        return Signal(symbol, "HOLD", "Momentum EMA Crossover", current_price, reasoning="No crossover signal")

    def bollinger_rsi_mean_reversion(
        self,
        df: pd.DataFrame,
        symbol: str,
        period: int = 20,
        std_dev: float = 2.0,
        rsi_period: int = 14,
        rsi_oversold: int = 30,
        rsi_overbought: int = 70,
    ) -> Signal:
        """Bollinger Band + RSI Mean Reversion.
        Entry Long: Price touches lower Bollinger Band and RSI < oversold.
        Entry Short: Price touches upper Bollinger Band and RSI > overbought.
        Exit: Price returns to middle band.
        """
        if len(df) < period + 5:
            return Signal(symbol, "HOLD", "Bollinger RSI Mean Reversion", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        current_price = float(close.iloc[-1])

        upper, middle, lower = Indicators.bollinger_bands(close, period, std_dev)
        rsi = Indicators.rsi(close, rsi_period)

        curr_lower = float(lower.iloc[-1])
        curr_upper = float(upper.iloc[-1])
        curr_middle = float(middle.iloc[-1])
        curr_rsi = float(rsi.iloc[-1])

        # Long entry: price at lower band, RSI oversold
        if current_price <= curr_lower * 1.01 and curr_rsi < rsi_oversold:
            stop_loss = current_price * 0.97
            take_profit = curr_middle
            return Signal(
                symbol, "BUY", "Bollinger RSI Mean Reversion", current_price,
                confidence=0.70, stop_loss=stop_loss, take_profit=take_profit,
                reasoning=f"Price at lower Bollinger Band, RSI oversold ({curr_rsi:.1f})",
            )

        # Long exit: price back to middle
        if current_price >= curr_middle * 0.99:
            return Signal(
                symbol, "SELL", "Bollinger RSI Mean Reversion", current_price,
                confidence=0.65, reasoning="Price returned to middle Bollinger Band",
            )

        # Short entry (overbought)
        if current_price >= curr_upper * 0.99 and curr_rsi > rsi_overbought:
            stop_loss = current_price * 1.03
            take_profit = curr_middle
            return Signal(
                symbol, "SELL", "Bollinger RSI Mean Reversion", current_price,
                confidence=0.70, stop_loss=stop_loss, take_profit=take_profit,
                reasoning=f"Price at upper Bollinger Band, RSI overbought ({curr_rsi:.1f})",
            )

        return Signal(symbol, "HOLD", "Bollinger RSI Mean Reversion", current_price, reasoning="No mean reversion condition")

    def atr_breakout(
        self,
        df: pd.DataFrame,
        symbol: str,
        lookback: int = 20,
        atr_multiplier: float = 2.0,
    ) -> Signal:
        """ATR Range Breakout with ATR-based risk sizing (Breakout Scanner).
        Entry: Price breaks above recent high + ATR multiplier.
        """
        if len(df) < lookback + 5:
            return Signal(symbol, "HOLD", "ATR Breakout", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        high = df["high"]
        low = df["low"]
        current_price = float(close.iloc[-1])

        atr = Indicators.atr(df, 14)
        curr_atr = float(atr.iloc[-1]) if not np.isnan(atr.iloc[-1]) else 0.0

        recent_high = float(high.iloc[-lookback:-1].max())
        recent_low = float(low.iloc[-lookback:-1].min())

        breakout_level = recent_high + (curr_atr * atr_multiplier)

        if current_price > breakout_level:
            stop_loss = recent_high - (curr_atr * 0.5)
            take_profit = current_price + (curr_atr * 3.0)
            return Signal(
                symbol, "BUY", "ATR Breakout", current_price,
                confidence=0.75, stop_loss=stop_loss, take_profit=take_profit,
                reasoning=f"Price broke above breakout level {breakout_level:.2f}",
            )

        return Signal(symbol, "HOLD", "ATR Breakout", current_price, reasoning="No breakout condition")

    def trend_following(
        self,
        df: pd.DataFrame,
        symbol: str,
        ema_fast_period: int = 20,
        ema_slow_period: int = 50,
        adx_period: int = 14,
        adx_threshold: float = 25.0,
    ) -> Signal:
        """Trend Following: EMA trend filter + ADX strength.
        Entry Long: Price above EMAs, fast EMA above slow EMA, ADX > threshold.
        """
        if len(df) < ema_slow_period + 10:
            return Signal(symbol, "HOLD", "Trend Following", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        current_price = float(close.iloc[-1])

        ema_fast = Indicators.ema(close, ema_fast_period)
        ema_slow = Indicators.ema(close, ema_slow_period)
        adx = Indicators.adx(df, adx_period)

        curr_fast = float(ema_fast.iloc[-1])
        curr_slow = float(ema_slow.iloc[-1])
        curr_adx = float(adx.iloc[-1])

        trend_up = curr_fast > curr_slow and current_price > curr_fast
        strong_trend = curr_adx > adx_threshold

        if trend_up and strong_trend:
            stop_loss = current_price * 0.97
            take_profit = current_price * 1.06
            return Signal(
                symbol, "BUY", "Trend Following", current_price,
                confidence=0.70, stop_loss=stop_loss, take_profit=take_profit,
                reasoning=f"Uptrend with strong ADX ({curr_adx:.1f})",
            )

        if not trend_up and curr_fast < curr_slow:
            return Signal(
                symbol, "SELL", "Trend Following", current_price,
                confidence=0.65, reasoning="Downtrend or trend weakening",
            )

        return Signal(symbol, "HOLD", "Trend Following", current_price, reasoning="No clear trend")