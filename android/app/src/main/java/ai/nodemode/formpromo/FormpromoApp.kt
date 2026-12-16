package ai.nodemode.formpromo

import android.app.Application

class FormpromoApp : Application() {
    val engine: Engine by lazy { Engine(this) }
}
