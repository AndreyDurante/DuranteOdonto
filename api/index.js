import mongoose from 'mongoose';
import { app } from '../backend/app.js';
import { connectDatabase } from '../backend/config/dbConnect.js';

let conexao;

export default async function handler(req, res) {
  if (mongoose.connection.readyState !== 1) {
    conexao ??= connectDatabase().finally(() => { conexao = undefined; });
    try {
      await conexao;
    } catch (error) {
      console.error('Erro no MongoDB:', error.name, error.message);
    }
  }
  return app(req, res);
}