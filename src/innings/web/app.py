"""The API server: data and models as JSON under /api. The website is in frontend/."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI

from ..stream import board
from . import v1
from .routes import (
    feed,
    forecasts,
    games,
    greatest,
    lab,
    market,
    news,
    season,
    slices,
    stats,
    stream,
    tagging,
    teams,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    board.start()   # begin following the live stream, if a Kafka broker has been named
    yield


app = FastAPI(title="Ducky Data", lifespan=lifespan)
for module in (stats, teams, feed, games, forecasts, market, lab, news, stream, season, slices, tagging,
               greatest):
    app.include_router(module.router)
app.mount("/v1", v1.api)   # the public stats API, with its own docs at /v1/docs
