"""Deterministic technical indicators and trading strategies.

All calculations are pure Python/NumPy/Pandas. No LLM involvement in signal generation.

Strategies:
- Momentum Rider: 12/26 EMA crossover with volume confirmation + EMA 50 trend filter
- Mean Reversion: Bollinger Band + RSI exhaustion with recovery confirmation
- Breakout Scanner: Range breakout with ATR-based risk sizing + volume/ADX confirmation
- Trend Following: DISABLED (merged into EMA momentum filters)
- RSP Momentum Pro: Relative Strength Pullback strategy (new)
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

    @staticmethod
    def detect_regime(nifty_df: pd.DataFrame) -> str:
        """Detect market regime using Nifty 50 data.

        Returns one of: TRENDING, SIDEWAYS, HIGH_VOLATILITY, BEARISH, NEUTRAL
        """
        if nifty_df is None or len(nifty_df) < 200:
            return "NEUTRAL"

        close = nifty_df["close"]
        high = nifty_df["high"]
        low = nifty_df["low"]

        ema50 = Indicators.ema(close, 50)
        ema200 = Indicators.ema(close, 200)
        adx = Indicators.adx(nifty_df, 14)
        atr = Indicators.atr(nifty_df, 14)
        atr_avg = Indicators.sma(atr, 20)

        curr_close = float(close.iloc[-1])
        curr_ema50 = float(ema50.iloc[-1])
        curr_ema200 = float(ema200.iloc[-1])
        curr_ema50_5ago = float(ema50.iloc[-6]) if len(ema50) >= 6 else curr_ema50
        curr_adx = float(adx.iloc[-1])
        curr_atr = float(atr.iloc[-1])
        curr_atr_avg = float(atr_avg.iloc[-1]) if not np.isnan(atr_avg.iloc[-1]) else curr_atr

        # Bearish market
        if curr_close < curr_ema200 and curr_ema50 < curr_ema50_5ago:
            return "BEARISH"

        # Strong trending market
        if curr_close > curr_ema50 and curr_ema50 > curr_ema50_5ago and curr_adx >= 20:
            return "TRENDING"

        # Sideways market
        if curr_adx < 18:
            return "SIDEWAYS"

        # Volatility expansion
        if curr_atr > curr_atr_avg * 1.25:
            return "HIGH_VOLATILITY"

        return "NEUTRAL"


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
        self.symbol = str(symbol)
        self.signal_type = str(signal_type)
        self.strategy_name = str(strategy_name)
        self.price = float(price) if price is not None else None
        self.confidence = float(confidence) if confidence is not None else 0.0
        self.stop_loss = float(stop_loss) if stop_loss is not None else None
        self.take_profit = float(take_profit) if take_profit is not None else None
        self.quantity_suggested = (
            float(quantity_suggested) if quantity_suggested is not None else None
        )
        self.risk_score = float(risk_score) if risk_score is not None else 0.0
        self.reasoning = str(reasoning) if reasoning is not None else ""

    def to_dict(self) -> Dict[str, Any]:
        """Convert to JSON-serializable dict."""
        return {
            "symbol": self.symbol,
            "signal_type": self.signal_type,
            "strategy_name": self.strategy_name,
            "price": self.price,
            "confidence": self.confidence,
            "stop_loss": self.stop_loss,
            "take_profit": self.take_profit,
            "quantity_suggested": self.quantity_suggested,
            "risk_score": self.risk_score,
            "reasoning": self.reasoning,
        }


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
        Entry: Fast EMA crosses above Slow EMA with volume > avg volume,
               price above EMA 50 trend filter, not chasing extended prices.
        Exit: Fast EMA crosses below Slow EMA.
        """
        if len(df) < max(slow_period, 50) + 5:
            return Signal(symbol, "HOLD", "Momentum EMA Crossover", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        volume = df["volume"]

        ema_fast = Indicators.ema(close, fast_period)
        ema_slow = Indicators.ema(close, slow_period)
        ema50 = Indicators.ema(close, 50)
        vol_sma = Indicators.volume_sma(volume, 20)

        current_price = float(close.iloc[-1])
        prev_fast = float(ema_fast.iloc[-2])
        prev_slow = float(ema_slow.iloc[-2])
        curr_fast = float(ema_fast.iloc[-1])
        curr_slow = float(ema_slow.iloc[-1])
        curr_ema50 = float(ema50.iloc[-1])
        curr_ema50_5ago = float(ema50.iloc[-6]) if len(ema50) >= 6 else curr_ema50
        curr_volume = float(volume.iloc[-1])
        avg_volume = float(vol_sma.iloc[-1]) if not np.isnan(vol_sma.iloc[-1]) else curr_volume

        # Crossover detection
        bullish_cross = prev_fast <= prev_slow and curr_fast > curr_slow
        bearish_cross = prev_fast >= prev_slow and curr_fast < curr_slow
        volume_confirmed = curr_volume > avg_volume * 1.2

        # Trend filter: price above EMA 50 and EMA 50 rising
        trend_ok = curr_ema50 > curr_ema50_5ago and current_price > curr_ema50

        # Avoid chasing extended prices: price not more than 2% above EMA 20
        ema20 = Indicators.ema(close, 20)
        curr_ema20 = float(ema20.iloc[-1])
        not_extended = current_price <= curr_ema20 * 1.02

        if bullish_cross and volume_confirmed and trend_ok and not_extended:
            stop_loss = current_price * 0.98
            take_profit = current_price * 1.04
            return Signal(
                symbol, "BUY", "Momentum EMA Crossover", current_price,
                confidence=0.75, stop_loss=stop_loss, take_profit=take_profit,
                reasoning="Fast EMA crossed above slow EMA with volume confirmation, EMA 50 trend OK",
            )
        if bearish_cross:
            return Signal(
                symbol, "SELL", "Momentum EMA Crossover", current_price,
                confidence=0.70, stop_loss=None, take_profit=None,
                reasoning="Fast EMA crossed below slow EMA",
            )
        return Signal(symbol, "HOLD", "Momentum EMA Crossover", current_price, reasoning="No crossover signal or trend filter not met")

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
        Entry Long: Price closes back inside lower Bollinger Band after touching it,
                    RSI recovered above oversold, RSI rising, ADX < 20 (sideways).
        Exit: Price returns to middle band.
        """
        if len(df) < period + 5:
            return Signal(symbol, "HOLD", "Bollinger RSI Mean Reversion", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        current_price = float(close.iloc[-1])
        prev_close = float(close.iloc[-2])

        upper, middle, lower = Indicators.bollinger_bands(close, period, std_dev)
        rsi = Indicators.rsi(close, rsi_period)
        adx = Indicators.adx(df, 14)

        curr_lower = float(lower.iloc[-1])
        curr_upper = float(upper.iloc[-1])
        curr_middle = float(middle.iloc[-1])
        curr_rsi = float(rsi.iloc[-1])
        prev_rsi = float(rsi.iloc[-2])
        curr_adx = float(adx.iloc[-1])

        # Long entry: price was below lower band, now back inside, RSI recovered
        prev_below_lower = prev_close < curr_lower
        price_back_inside = current_price > curr_lower
        rsi_recovered = curr_rsi > rsi_oversold
        rsi_rising = curr_rsi > prev_rsi
        low_adx = curr_adx < 20

        if prev_below_lower and price_back_inside and rsi_recovered and rsi_rising and low_adx:
            stop_loss = curr_lower * 0.97
            take_profit = curr_middle
            return Signal(
                symbol, "BUY", "Bollinger RSI Mean Reversion", current_price,
                confidence=0.70, stop_loss=stop_loss, take_profit=take_profit,
                reasoning=f"Price recovered inside lower Bollinger Band, RSI {curr_rsi:.1f} > {rsi_oversold}, ADX {curr_adx:.1f}",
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
        Entry: Price breaks above 20-day high + ATR multiplier,
               volume > 1.5x avg, ADX > 20 and rising,
               not chasing if price already > 0.75 ATR above breakout.
        """
        if len(df) < lookback + 5:
            return Signal(symbol, "HOLD", "ATR Breakout", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        high = df["high"]
        low = df["low"]
        volume = df["volume"]
        current_price = float(close.iloc[-1])

        atr = Indicators.atr(df, 14)
        curr_atr = float(atr.iloc[-1]) if not np.isnan(atr.iloc[-1]) else 0.0

        recent_high = float(high.iloc[-lookback:-1].max())
        recent_low = float(low.iloc[-lookback:-1].min())

        breakout_level = recent_high + (curr_atr * atr_multiplier)

        adx = Indicators.adx(df, 14)
        curr_adx = float(adx.iloc[-1])
        prev_adx = float(adx.iloc[-2])

        vol_sma = Indicators.volume_sma(volume, 20)
        curr_volume = float(volume.iloc[-1])
        avg_volume = float(vol_sma.iloc[-1]) if not np.isnan(vol_sma.iloc[-1]) else curr_volume

        # Extension check: skip if price already > 0.75 ATR above breakout level
        extended = current_price > breakout_level + (curr_atr * 0.75)

        breakout_confirmed = (
            current_price > breakout_level
            and curr_volume > avg_volume * 1.5
            and curr_adx > 20
            and curr_adx > prev_adx
            and not extended
        )

        if breakout_confirmed:
            stop_loss = recent_high - (curr_atr * 0.5)
            take_profit = current_price + (curr_atr * 3.0)
            return Signal(
                symbol, "BUY", "ATR Breakout", current_price,
                confidence=0.75, stop_loss=stop_loss, take_profit=take_profit,
                reasoning=f"Price broke above 20-day high + ATR with volume and ADX confirmation",
            )

        return Signal(symbol, "HOLD", "ATR Breakout", current_price, reasoning="No breakout condition or filters not met")

    def rsp_momentum_pro(
        self,
        df: pd.DataFrame,
        symbol: str,
        nifty_df: pd.DataFrame,
    ) -> Signal:
        """RSP Momentum Pro: Relative Strength Pullback strategy.

        Step 1: Rank by relative strength vs Nifty (63-day + 126-day).
        Step 2: Trend conditions - close > EMA20 > EMA50 > EMA50 5 days ago, RSI > 50.
        Step 3: Pullback to EMA20 within last 5 sessions (low within +/- ATR band).
        Step 4: Entry confirmation - close > prev day high, close > EMA20,
                RSI between 50 and 68, volume > 1.15x avg.
        Step 5: Stop loss = min(pullback_low - 0.2*ATR, entry - 1.5*ATR),
                reject if stop distance > 2.5 ATR.
        Step 6: Exit at 2R profit with trailing stop, or EMA20 breach for 2 days,
                or max 15 holding days.
        """
        if len(df) < 127 or nifty_df is None or len(nifty_df) < 127:
            return Signal(symbol, "HOLD", "RSP Momentum Pro", float(df["close"].iloc[-1]), reasoning="Insufficient data")

        close = df["close"]
        high = df["high"]
        low = df["low"]
        volume = df["volume"]
        current_price = float(close.iloc[-1])

        # --- Step 1: Relative strength ranking ---
        stock_ret_63 = float(close.iloc[-1] / close.iloc[-64] - 1)
        nifty_ret_63 = float(nifty_df["close"].iloc[-1] / nifty_df["close"].iloc[-64] - 1)
        rs_63 = stock_ret_63 - nifty_ret_63

        stock_ret_126 = float(close.iloc[-22] / close.iloc[-127] - 1)
        nifty_ret_126 = float(nifty_df["close"].iloc[-22] / nifty_df["close"].iloc[-127] - 1)
        rs_126 = stock_ret_126 - nifty_ret_126

        rs_score = 0.50 * rs_63 + 0.50 * rs_126

        # --- Step 2: Trend conditions ---
        ema20 = Indicators.ema(close, 20)
        ema50 = Indicators.ema(close, 50)
        rsi = Indicators.rsi(close, 14)
        atr = Indicators.atr(df, 14)

        curr_ema20 = float(ema20.iloc[-1])
        curr_ema50 = float(ema50.iloc[-1])
        curr_ema50_5ago = float(ema50.iloc[-6]) if len(ema50) >= 6 else curr_ema50
        curr_rsi = float(rsi.iloc[-1])
        curr_atr = float(atr.iloc[-1]) if not np.isnan(atr.iloc[-1]) else 0.0

        trend_ok = (
            current_price > curr_ema20
            and curr_ema20 > curr_ema50
            and curr_ema50 > curr_ema50_5ago
            and curr_rsi > 50
        )

        if not trend_ok:
            return Signal(symbol, "HOLD", "RSP Momentum Pro", current_price, reasoning="Trend conditions not met")

        # --- Step 3: Pullback detection within last 5 sessions ---
        pullback_detected = False
        pullback_low = current_price
        for i in range(1, 6):
            idx = -(i + 1)
            low_i = float(low.iloc[idx])
            ema20_i = float(ema20.iloc[idx])
            atr_i = float(atr.iloc[idx]) if not np.isnan(atr.iloc[idx]) else 0.0
            if low_i <= ema20_i + 0.25 * atr_i and low_i >= ema20_i - 0.80 * atr_i:
                pullback_detected = True
                pullback_low = min(pullback_low, low_i)

        if not pullback_detected:
            return Signal(symbol, "HOLD", "RSP Momentum Pro", current_price, reasoning="No pullback to EMA20 in last 5 sessions")

        # --- Step 4: Entry confirmation ---
        prev_high = float(high.iloc[-2])
        curr_volume = float(volume.iloc[-1])
        vol_sma = Indicators.volume_sma(volume, 20)
        avg_volume = float(vol_sma.iloc[-1]) if not np.isnan(vol_sma.iloc[-1]) else curr_volume

        entry_trigger = prev_high + (0.05 * curr_atr)

        buy_condition = (
            current_price > prev_high
            and current_price > curr_ema20
            and 50 < curr_rsi < 68
            and curr_volume > avg_volume * 1.15
        )

        if not buy_condition:
            return Signal(
                symbol, "HOLD", "RSP Momentum Pro", current_price,
                reasoning=f"Entry not confirmed, trigger at {entry_trigger:.2f}, RS score {rs_score:.3f}",
            )

        # --- Step 5: Stop loss ---
        sl1 = pullback_low - (0.20 * curr_atr)
        sl2 = current_price - (1.5 * curr_atr)
        stop_loss = min(sl1, sl2)

        # Reject if stop distance exceeds 2.5 ATR
        if (current_price - stop_loss) > 2.5 * curr_atr:
            return Signal(symbol, "HOLD", "RSP Momentum Pro", current_price, reasoning="Stop distance exceeds 2.5 ATR")

        take_profit = current_price + 2.0 * (current_price - stop_loss)

        return Signal(
            symbol, "BUY", "RSP Momentum Pro", current_price,
            confidence=0.80, stop_loss=stop_loss, take_profit=take_profit,
            reasoning=f"RS score {rs_score:.3f}, pullback to EMA20, entry trigger {entry_trigger:.2f}",
        )

    def trend_following(
        self,
        df: pd.DataFrame,
        symbol: str,
        ema_fast_period: int = 20,
        ema_slow_period: int = 50,
        adx_period: int = 14,
        adx_threshold: float = 25.0,
    ) -> Signal:
        """Trend Following: DISABLED.
        Merged into Momentum EMA Crossover trend filters (EMA 50 + not extended).
        Kept for backward compatibility; always returns HOLD.
        """
        return Signal(
            symbol, "HOLD", "Trend Following", float(df["close"].iloc[-1]),
            reasoning="Strategy disabled; merged into Momentum EMA Crossover trend filters",
        )