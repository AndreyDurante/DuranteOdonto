import { Router } from 'express';
import {
  listarDentistas,
  obterDentista,
} from '../controllers/dentistaController.js';
import { validarId } from '../middlewares/validarEntrada.js';

const router = Router();

router.get('/', listarDentistas);
router.get('/:id', validarId(), obterDentista);

export default router;
