import express from "express";
export const parseJson = express.json({ limit: "100kb", inflate: false });
