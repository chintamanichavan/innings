"""The greatest in Test cricket: judged ratings with the measured numbers beside them."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from .. import greatest

router = APIRouter(prefix="/api")


@router.get("/greatest")
def board(tab: str = "batters"):
    if tab not in greatest.TAB:
        raise HTTPException(400, f"tab must be one of {', '.join(greatest.TAB)}")
    return greatest.board(tab)
